import crypto from 'node:crypto';

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/**
 * Verify an Ed25519 issuer signature offline using the protocol's base64 public key.
 */
export function verifyCredentialSignature(credential, issuerPublicKeyBase64) {
  if (!credential?.issuerSignature || !issuerPublicKeyBase64) {
    return false;
  }

  const rawPubkey = Buffer.from(issuerPublicKeyBase64, 'base64');
  if (rawPubkey.length !== 32) {
    return false;
  }

  const payload = {
    did: credential.did,
    walletAddress: credential.walletAddress,
    type: credential.type,
    claimSummary: credential.claimSummary,
    proofCommitment: credential.proofCommitment,
    commitment: credential.commitment,
    issuedAt: credential.issuedAt,
    expiresAt: credential.expiresAt,
  };

  const spkiDer = Buffer.concat([ED25519_SPKI_PREFIX, rawPubkey]);
  const keyObject = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
  return crypto.verify(
    null,
    Buffer.from(JSON.stringify(payload), 'utf8'),
    keyObject,
    Buffer.from(credential.issuerSignature, 'base64'),
  );
}

/**
 * Create a Verify-ID server client for backend, mobile API, or game servers.
 */
export function createVerifyIdClient({ apiUrl = 'http://localhost:4000/api', issuerPublicKey = '' } = {}) {
  const base = apiUrl.replace(/\/$/, '');
  let cachedIssuerKey = issuerPublicKey;

  async function getJson(path) {
    const res = await fetch(`${base}${path}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Verify-ID request failed (${res.status})`);
    }
    return data;
  }

  return {
    async fetchIssuerPublicKey() {
      const data = await getJson('/issuer/public-key');
      cachedIssuerKey = data.issuerPublicKey;
      return cachedIssuerKey;
    },

    async verifyWallet(walletAddress, { verificationType } = {}) {
      const data = await getJson(`/verify/status/${encodeURIComponent(walletAddress)}`);
      const active = (data.credentials || []).filter(
        (c) => c.status === 'active' && (!verificationType || c.type === verificationType),
      );
      return {
        verified: active.length > 0,
        activeCount: active.length,
        credentials: active,
      };
    },

    verifyDid(did) {
      return getJson(`/verify/did/${encodeURIComponent(did)}`);
    },

    async verifyOfflineCredential(credential) {
      if (!credential || credential.revoked) {
        return { valid: false, reason: 'revoked' };
      }
      if (credential.expiresAt && new Date(credential.expiresAt).getTime() <= Date.now()) {
        return { valid: false, reason: 'expired' };
      }
      const pubkey = cachedIssuerKey || credential.issuerPublicKey || (await this.fetchIssuerPublicKey());
      const signatureValid = verifyCredentialSignature(credential, pubkey);
      return {
        valid: signatureValid,
        reason: signatureValid ? 'active' : 'invalid_issuer_signature',
      };
    },
  };
}

/**
 * Express/Connect middleware enforcing an active Verify-ID credential on incoming requests.
 */
export function requireVerifiedWallet({ apiUrl, verificationType } = {}) {
  const client = createVerifyIdClient({ apiUrl });

  return async function verifyIdMiddleware(req, res, next) {
    try {
      const walletAddress = req.headers?.['x-wallet-address'] || req.query?.wallet;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Missing x-wallet-address header.' });
      }
      const status = await client.verifyWallet(String(walletAddress), { verificationType });
      if (!status.verified) {
        return res.status(403).json({ error: 'Wallet lacks an active Verify-ID credential.' });
      }
      req.verifyId = status;
      return next();
    } catch (err) {
      return res.status(502).json({ error: err.message || 'Verification check failed.' });
    }
  };
}
