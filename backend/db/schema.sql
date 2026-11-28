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
  on_chain_slot BIGINT,
  on_chain_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  issuer_public_key TEXT NOT NULL,
  issuer_signature TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  revoked_at TIMESTAMPTZ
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
  over_18 BOOLEAN NOT NULL DEFAULT FALSE,
  commitment TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kyc_wallet ON kyc_attestations (wallet_address);

CREATE TABLE IF NOT EXISTS indexed_transactions (
  tx_signature TEXT PRIMARY KEY,
  program_id TEXT NOT NULL,
  slot BIGINT NOT NULL,
  block_time TIMESTAMPTZ,
  status TEXT NOT NULL,
  indexed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profiles (
  wallet_address TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  primary_badge TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
