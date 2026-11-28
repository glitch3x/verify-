import crypto from 'node:crypto';

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP = new Map([...BASE58_ALPHABET].map((ch, idx) => [ch, idx]));

// ASN.1 SPKI header for 32-byte Ed25519 raw public keys
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/**
 * Decode a base58 string into a Buffer. Throws if invalid base58 characters are present.
 */
export function decodeBase58(input) {
  if (typeof input !== 'string' || input.length === 0) {
    throw new Error('Base58 input must be a non-empty string.');
  }

  let zeros = 0;
  while (zeros < input.length && input[zeros] === '1') {
    zeros += 1;
  }

  const bytes = [];
  for (let i = zeros; i < input.length; i += 1) {
    const val = BASE58_MAP.get(input[i]);
    if (val === undefined) {
      throw new Error('Invalid base58 character.');
    }
    let carry = val;
    for (let j = 0; j < bytes.length; j += 1) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }

  const out = Buffer.alloc(zeros + bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    out[out.length - 1 - i] = bytes[i];
  }
  return out;
}

/**
 * Validate a Solana public key (base58 string decoding to 32 bytes) and return the 32-byte Buffer.
 */
export function parseSolanaPublicKey(address) {
  const decoded = decodeBase58(address);
  if (decoded.length !== 32) {
    throw new Error('Solana public key must decode to 32 bytes.');
  }
  return decoded;
}

/**
 * Verify an Ed25519 signature produced by a Solana wallet over a UTF-8 message.
 */
export function verifySolanaSignature({ walletAddress, message, signatureBase64 }) {
  const pubkeyBytes = parseSolanaPublicKey(walletAddress);
  const sigBytes = Buffer.from(signatureBase64, 'base64');
  if (sigBytes.length !== 64) {
    return false;
  }

  const spkiDer = Buffer.concat([ED25519_SPKI_PREFIX, pubkeyBytes]);
  const keyObject = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
  return crypto.verify(null, Buffer.from(message, 'utf8'), keyObject, sigBytes);
}

/**
 * Generate a SHA-256 zero-knowledge commitment hex string for an issued credential.
 */
export function createCommitmentHash({ walletAddress, verificationType, nonce }) {
  return crypto
    .createHash('sha256')
    .update(`${walletAddress}:${verificationType}:${nonce}`)
    .digest('hex');
}
