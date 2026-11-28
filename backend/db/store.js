import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import Redis from 'ioredis';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SQLITE_FILE = path.join(__dirname, '..', 'data', 'verify-id.sqlite');
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS credentials (
  did TEXT PRIMARY KEY,
  wallet_address TEXT NOT NULL,
  verification_type TEXT NOT NULL,
  claim_summary TEXT NOT NULL,
  proof_commitment TEXT NOT NULL,
  commitment TEXT NOT NULL,
  nullifier TEXT,
  mode TEXT NOT NULL,
  tx_signature TEXT,
  on_chain_slot INTEGER,
  on_chain_confirmed INTEGER NOT NULL DEFAULT 0,
  issuer_public_key TEXT NOT NULL,
  issuer_signature TEXT NOT NULL,
  issued_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_credentials_wallet ON credentials (wallet_address);
CREATE INDEX IF NOT EXISTS idx_credentials_nullifier ON credentials (nullifier);

CREATE TABLE IF NOT EXISTS kyc_attestations (
  event_id TEXT PRIMARY KEY,
  wallet_address TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  country TEXT NOT NULL,
  over_18 INTEGER NOT NULL DEFAULT 0,
  commitment TEXT NOT NULL,
  received_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_kyc_wallet ON kyc_attestations (wallet_address);

CREATE TABLE IF NOT EXISTS indexed_transactions (
  tx_signature TEXT PRIMARY KEY,
  program_id TEXT NOT NULL,
  slot INTEGER NOT NULL,
  block_time TEXT,
  status TEXT NOT NULL,
  indexed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  wallet_address TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  primary_badge TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
`;

function mapCredentialRow(row) {
  if (!row) return null;
  return {
    did: row.did,
    walletAddress: row.wallet_address,
    type: row.verification_type,
    claimSummary: row.claim_summary,
    proofCommitment: row.proof_commitment,
    commitment: row.commitment,
    nullifier: row.nullifier || null,
    mode: row.mode,
    txSignature: row.tx_signature,
    onChainSlot: row.on_chain_slot !== null && row.on_chain_slot !== undefined ? Number(row.on_chain_slot) : null,
    onChainConfirmed: Boolean(row.on_chain_confirmed),
    issuerPublicKey: row.issuer_public_key,
    issuerSignature: row.issuer_signature,
    issuedAt: new Date(row.issued_at).toISOString(),
    expiresAt: new Date(row.expires_at).toISOString(),
    revoked: Boolean(row.revoked),
    revokedAt: row.revoked_at ? new Date(row.revoked_at).toISOString() : null,
  };
}

function createMemoryCache() {
  const store = new Map();
  const counters = new Map();

  return {
    engine: 'memory',
    async setJson(key, value, ttlSeconds) {
      store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    },
    async takeJson(key) {
      const entry = store.get(key);
      store.delete(key);
      if (!entry || entry.expiresAt <= Date.now()) return null;
      return entry.value;
    },
    async incrementRateLimit(key, windowSeconds) {
      const now = Date.now();
      const entry = counters.get(key);
      if (!entry || entry.resetAt <= now) {
        const next = { count: 1, resetAt: now + windowSeconds * 1000 };
        counters.set(key, next);
        return { count: 1, resetSeconds: windowSeconds };
      }
      entry.count += 1;
      return { count: entry.count, resetSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    },
    async close() {
      store.clear();
      counters.clear();
    },
  };
}

function createRedisCache(redisUrl) {
  const client = new Redis(redisUrl, { maxRetriesPerRequest: 2 });
  return {
    engine: 'redis',
    async setJson(key, value, ttlSeconds) {
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    },
    async takeJson(key) {
      const raw = await client.getdel(key);
      return raw ? JSON.parse(raw) : null;
    },
    async incrementRateLimit(key, windowSeconds) {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSeconds);
      }
      const ttl = await client.ttl(key);
      return { count, resetSeconds: ttl > 0 ? ttl : windowSeconds };
    },
    async close() {
      await client.quit();
    },
  };
}

/**
 * Create the unified Verify-ID persistence & cache layer (Postgres+Redis in prod, SQLite+Memory locally).
 */
export async function createDataLayer({
  databaseUrl = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '',
  redisUrl = process.env.REDIS_URL || '',
  sqliteFile = process.env.SQLITE_FILE || DEFAULT_SQLITE_FILE,
} = {}) {
  const cache = redisUrl ? createRedisCache(redisUrl) : createMemoryCache();

  if (databaseUrl) {
    const useSsl =
      process.env.DATABASE_SSL === 'true' ||
      /supabase\.co|supabase\.com|sslmode=require/i.test(databaseUrl);
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    const schemaSql = await fs.readFile(SCHEMA_FILE, 'utf8');
    await pool.query(schemaSql);

    return {
      storageEngine: 'postgres',
      cacheEngine: cache.engine,
      putChallenge: (id, data, ttlSec = 300) => cache.setJson(`challenge:${id}`, data, ttlSec),
      takeChallenge: (id) => cache.takeJson(`challenge:${id}`),
      putOAuthState: (state, data, ttlSec = 300) => cache.setJson(`oauth:${state}`, data, ttlSec),
      takeOAuthState: (state) => cache.takeJson(`oauth:${state}`),
      checkRateLimit: (key, windowSec) => cache.incrementRateLimit(`rl:${key}`, windowSec),

      async hasActiveNullifier(nullifier) {
        if (!nullifier) return false;
        const { rows } = await pool.query(
          'SELECT 1 FROM credentials WHERE nullifier = $1 AND revoked = FALSE AND expires_at > NOW() LIMIT 1',
          [nullifier],
        );
        return rows.length > 0;
      },

      async insertCredential(c) {
        await pool.query(
          `INSERT INTO credentials (
            did, wallet_address, verification_type, claim_summary, proof_commitment, commitment, nullifier,
            mode, tx_signature, on_chain_slot, on_chain_confirmed, issuer_public_key, issuer_signature,
            issued_at, expires_at, revoked, revoked_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
          [
            c.did,
            c.walletAddress,
            c.type,
            c.claimSummary,
            c.proofCommitment,
            c.commitment,
            c.nullifier,
            c.mode,
            c.txSignature,
            c.onChainSlot,
            c.onChainConfirmed,
            c.issuerPublicKey,
            c.issuerSignature,
            c.issuedAt,
            c.expiresAt,
            c.revoked,
            c.revokedAt,
          ],
        );
        return c;
      },

      async findCredentialByDid(did) {
        const { rows } = await pool.query('SELECT * FROM credentials WHERE did = $1 LIMIT 1', [did]);
        return mapCredentialRow(rows[0]);
      },

      async findCredentialsByWallet(walletAddress) {
        const { rows } = await pool.query(
          'SELECT * FROM credentials WHERE wallet_address = $1 ORDER BY issued_at ASC',
          [walletAddress],
        );
        return rows.map(mapCredentialRow);
      },

      async revokeCredential({ did, walletAddress, revokedAt }) {
        const { rows } = await pool.query(
          'UPDATE credentials SET revoked = TRUE, revoked_at = $3 WHERE did = $1 AND wallet_address = $2 RETURNING *',
          [did, walletAddress, revokedAt],
        );
        return mapCredentialRow(rows[0]);
      },

      async confirmOnChainTx({ did, walletAddress, txSignature, slot }) {
        const { rows } = await pool.query(
          `UPDATE credentials
           SET tx_signature = $3, on_chain_slot = $4, on_chain_confirmed = TRUE
           WHERE did = $1 AND wallet_address = $2
           RETURNING *`,
          [did, walletAddress, txSignature, slot],
        );
        return mapCredentialRow(rows[0]);
      },

      async saveKycAttestation(record) {
        const { rowCount } = await pool.query(
          `INSERT INTO kyc_attestations (event_id, wallet_address, provider, status, doc_type, country, over_18, commitment, received_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (event_id) DO NOTHING`,
          [
            record.eventId,
            record.walletAddress,
            record.provider,
            record.status,
            record.docType,
            record.country,
            record.over18,
            record.commitment,
            record.receivedAt,
          ],
        );
        return rowCount > 0;
      },

      async getLatestKycAttestation(walletAddress) {
        const { rows } = await pool.query(
          'SELECT * FROM kyc_attestations WHERE wallet_address = $1 ORDER BY received_at DESC LIMIT 1',
          [walletAddress],
        );
        if (!rows[0]) return null;
        return {
          eventId: rows[0].event_id,
          walletAddress: rows[0].wallet_address,
          provider: rows[0].provider,
          status: rows[0].status,
          docType: rows[0].doc_type,
          country: rows[0].country,
          over18: Boolean(rows[0].over_18),
          commitment: rows[0].commitment,
          receivedAt: new Date(rows[0].received_at).toISOString(),
        };
      },

      async recordIndexedTx(tx) {
        await pool.query(
          `INSERT INTO indexed_transactions (tx_signature, program_id, slot, block_time, status)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (tx_signature) DO NOTHING`,
          [tx.txSignature, tx.programId, tx.slot, tx.blockTime, tx.status],
        );
      },

      async getStatsSnapshot() {
        const { rows: creds } = await pool.query('SELECT * FROM credentials ORDER BY issued_at DESC');
        const { rows: idxRows } = await pool.query(
          'SELECT COUNT(*)::int AS count, MAX(slot)::bigint AS last_slot FROM indexed_transactions',
        );
        return {
          credentials: creds.map(mapCredentialRow),
          indexedTransactionsCount: idxRows[0]?.count || 0,
          lastIndexedSlot: idxRows[0]?.last_slot ? Number(idxRows[0].last_slot) : null,
        };
      },

      async getProfile(walletAddress) {
        const { rows } = await pool.query(
          'SELECT * FROM profiles WHERE wallet_address = $1 LIMIT 1',
          [walletAddress],
        );
        if (!rows[0]) return null;
        return {
          walletAddress: rows[0].wallet_address,
          displayName: rows[0].display_name || '',
          bio: rows[0].bio || '',
          primaryBadge: rows[0].primary_badge || '',
          updatedAt: new Date(rows[0].updated_at).toISOString(),
        };
      },

      async upsertProfile({ walletAddress, displayName, bio, primaryBadge, updatedAt }) {
        const { rows } = await pool.query(
          `INSERT INTO profiles (wallet_address, display_name, bio, primary_badge, updated_at)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (wallet_address)
           DO UPDATE SET display_name = $2, bio = $3, primary_badge = $4, updated_at = $5
           RETURNING *`,
          [walletAddress, displayName, bio, primaryBadge, updatedAt],
        );
        return {
          walletAddress: rows[0].wallet_address,
          displayName: rows[0].display_name || '',
          bio: rows[0].bio || '',
          primaryBadge: rows[0].primary_badge || '',
          updatedAt: new Date(rows[0].updated_at).toISOString(),
        };
      },

      async close() {
        await cache.close();
        await pool.end();
      },
    };
  }

  // SQLite local storage (via Node 24 built-in node:sqlite)
  if (sqliteFile !== ':memory:') {
    await fs.mkdir(path.dirname(sqliteFile), { recursive: true });
  }
  const db = new DatabaseSync(sqliteFile);
  db.exec(SQLITE_SCHEMA);

  return {
    storageEngine: 'sqlite',
    cacheEngine: cache.engine,
    putChallenge: (id, data, ttlSec = 300) => cache.setJson(`challenge:${id}`, data, ttlSec),
    takeChallenge: (id) => cache.takeJson(`challenge:${id}`),
    putOAuthState: (state, data, ttlSec = 300) => cache.setJson(`oauth:${state}`, data, ttlSec),
    takeOAuthState: (state) => cache.takeJson(`oauth:${state}`),
    checkRateLimit: (key, windowSec) => cache.incrementRateLimit(`rl:${key}`, windowSec),

    async hasActiveNullifier(nullifier) {
      if (!nullifier) return false;
      const nowIso = new Date().toISOString();
      const row = db
        .prepare('SELECT 1 FROM credentials WHERE nullifier = ? AND revoked = 0 AND expires_at > ? LIMIT 1')
        .get(nullifier, nowIso);
      return Boolean(row);
    },

    async insertCredential(c) {
      db.prepare(
        `INSERT INTO credentials (
          did, wallet_address, verification_type, claim_summary, proof_commitment, commitment, nullifier,
          mode, tx_signature, on_chain_slot, on_chain_confirmed, issuer_public_key, issuer_signature,
          issued_at, expires_at, revoked, revoked_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        c.did,
        c.walletAddress,
        c.type,
        c.claimSummary,
        c.proofCommitment,
        c.commitment,
        c.nullifier,
        c.mode,
        c.txSignature,
        c.onChainSlot,
        c.onChainConfirmed ? 1 : 0,
        c.issuerPublicKey,
        c.issuerSignature,
        c.issuedAt,
        c.expiresAt,
        c.revoked ? 1 : 0,
        c.revokedAt,
      );
      return c;
    },

    async findCredentialByDid(did) {
      const row = db.prepare('SELECT * FROM credentials WHERE did = ? LIMIT 1').get(did);
      return mapCredentialRow(row);
    },

    async findCredentialsByWallet(walletAddress) {
      const rows = db
        .prepare('SELECT * FROM credentials WHERE wallet_address = ? ORDER BY issued_at ASC')
        .all(walletAddress);
      return rows.map(mapCredentialRow);
    },

    async revokeCredential({ did, walletAddress, revokedAt }) {
      const res = db
        .prepare('UPDATE credentials SET revoked = 1, revoked_at = ? WHERE did = ? AND wallet_address = ?')
        .run(revokedAt, did, walletAddress);
      if (res.changes === 0) return null;
      return mapCredentialRow(db.prepare('SELECT * FROM credentials WHERE did = ? LIMIT 1').get(did));
    },

    async confirmOnChainTx({ did, walletAddress, txSignature, slot }) {
      const res = db
        .prepare(
          'UPDATE credentials SET tx_signature = ?, on_chain_slot = ?, on_chain_confirmed = 1 WHERE did = ? AND wallet_address = ?',
        )
        .run(txSignature, slot, did, walletAddress);
      if (res.changes === 0) return null;
      return mapCredentialRow(db.prepare('SELECT * FROM credentials WHERE did = ? LIMIT 1').get(did));
    },

    async saveKycAttestation(record) {
      const existing = db.prepare('SELECT 1 FROM kyc_attestations WHERE event_id = ?').get(record.eventId);
      if (existing) return false;
      db.prepare(
        `INSERT INTO kyc_attestations (event_id, wallet_address, provider, status, doc_type, country, over_18, commitment, received_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
      ).run(
        record.eventId,
        record.walletAddress,
        record.provider,
        record.status,
        record.docType,
        record.country,
        record.over18 ? 1 : 0,
        record.commitment,
        record.receivedAt,
      );
      return true;
    },

    async getLatestKycAttestation(walletAddress) {
      const row = db
        .prepare('SELECT * FROM kyc_attestations WHERE wallet_address = ? ORDER BY received_at DESC LIMIT 1')
        .get(walletAddress);
      if (!row) return null;
      return {
        eventId: row.event_id,
        walletAddress: row.wallet_address,
        provider: row.provider,
        status: row.status,
        docType: row.doc_type,
        country: row.country,
        over18: Boolean(row.over_18),
        commitment: row.commitment,
        receivedAt: row.received_at,
      };
    },

    async recordIndexedTx(tx) {
      db.prepare(
        `INSERT OR IGNORE INTO indexed_transactions (tx_signature, program_id, slot, block_time, status, indexed_at)
         VALUES (?,?,?,?,?,?)`,
      ).run(tx.txSignature, tx.programId, tx.slot, tx.blockTime, tx.status, new Date().toISOString());
    },

    async getStatsSnapshot() {
      const creds = db.prepare('SELECT * FROM credentials ORDER BY issued_at DESC').all();
      const idx = db
        .prepare('SELECT COUNT(*) AS count, MAX(slot) AS last_slot FROM indexed_transactions')
        .get();
      return {
        credentials: creds.map(mapCredentialRow),
        indexedTransactionsCount: idx?.count || 0,
        lastIndexedSlot: idx?.last_slot !== null && idx?.last_slot !== undefined ? Number(idx.last_slot) : null,
      };
    },

    async getProfile(walletAddress) {
      const row = db
        .prepare('SELECT * FROM profiles WHERE wallet_address = ? LIMIT 1')
        .get(walletAddress);
      if (!row) return null;
      return {
        walletAddress: row.wallet_address,
        displayName: row.display_name || '',
        bio: row.bio || '',
        primaryBadge: row.primary_badge || '',
        updatedAt: row.updated_at,
      };
    },

    async upsertProfile({ walletAddress, displayName, bio, primaryBadge, updatedAt }) {
      db.prepare(
        `INSERT INTO profiles (wallet_address, display_name, bio, primary_badge, updated_at)
         VALUES (?,?,?,?,?)
         ON CONFLICT(wallet_address)
         DO UPDATE SET display_name = excluded.display_name, bio = excluded.bio, primary_badge = excluded.primary_badge, updated_at = excluded.updated_at`,
      ).run(walletAddress, displayName, bio, primaryBadge, updatedAt);
      return { walletAddress, displayName, bio, primaryBadge, updatedAt };
    },

    async close() {
      await cache.close();
      db.close();
    },
  };
}
