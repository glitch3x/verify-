import { PublicKey } from '@solana/web3.js';

const TYPE_CODES = {
  'Social Proof': 0,
  'Real Identity (KYC)': 1,
  'Asset Verification': 2,
};

const encoder = new TextEncoder();

function readInt64LE(bytes, offset) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return Number(view.getBigInt64(offset, true));
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/**
 * Query Verify-ID REST API for a wallet's verification status and active credentials.
 */
export async function fetchWalletVerification({ apiUrl, walletAddress, verificationType }) {
  const base = apiUrl.replace(/\/$/, '');
  const res = await fetch(`${base}/verify/status/${encodeURIComponent(walletAddress)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Verify-ID API error (${res.status})`);
  }

  const credentials = Array.isArray(data.credentials) ? data.credentials : [];
  const matching = verificationType
    ? credentials.filter((c) => c.type === verificationType && c.status === 'active')
    : credentials.filter((c) => c.status === 'active');

  return {
    verified: matching.length > 0,
    activeCount: matching.length,
    credentials: matching,
    allCredentials: credentials,
  };
}

/**
 * Derive and inspect the on-chain CredentialRecord PDA directly via Solana JSON-RPC (no backend required).
 */
export async function fetchOnChainCredential({
  rpcUrl,
  programId,
  walletAddress,
  verificationType = 'Social Proof',
}) {
  const programPubkey = new PublicKey(programId);
  const walletPubkey = new PublicKey(walletAddress);
  const typeCode = TYPE_CODES[verificationType] ?? 0;

  const [credentialPda] = await PublicKey.findProgramAddress(
    [encoder.encode('verify_id'), walletPubkey.toBytes(), new Uint8Array([typeCode])],
    programPubkey,
  );

  const rpcRes = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getAccountInfo',
      params: [credentialPda.toBase58(), { encoding: 'base64', commitment: 'confirmed' }],
    }),
  });
  const json = await rpcRes.json();
  if (json.error) {
    throw new Error(json.error.message || 'Solana RPC error.');
  }
  const account = json.result?.value;
  if (!account || !account.data?.[0]) {
    return { verified: false, pda: credentialPda.toBase58(), reason: 'not_found' };
  }

  const raw = base64ToBytes(account.data[0]);
  // Anchor layout: 8 disc + 32 authority + 32 issuer + 1 type + 32 commitment + 32 nullifier + 8 issued_at + 8 expires_at + 1 revoked
  if (raw.length < 154) {
    return { verified: false, pda: credentialPda.toBase58(), reason: 'invalid_account_data' };
  }

  const issuedAt = readInt64LE(raw, 137);
  const expiresAt = readInt64LE(raw, 145);
  const revoked = raw[153] === 1;
  const nowSec = Math.floor(Date.now() / 1000);
  const active = !revoked && expiresAt > nowSec;

  return {
    verified: active,
    pda: credentialPda.toBase58(),
    revoked,
    issuedAt,
    expiresAt,
    reason: revoked ? 'revoked' : expiresAt <= nowSec ? 'expired' : 'active',
  };
}
