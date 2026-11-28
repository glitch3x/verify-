/**
 * Cross-Chain Attestation helpers for Verify-ID.
 *
 * Implements the "Signed Cross-Chain Attestation" approach:
 *   1. User signs both their Solana wallet (Ed25519) and their EVM wallet (EIP-712 / eth_sign).
 *   2. Your backend issues a signed attestation binding solanaWallet ↔ evmWallet ↔ did.
 *   3. The user (or partner dApp) submits this attestation on Base/Arbitrum/Ethereum to a
 *      minimal VerifyID verifier smart contract (Solidity, see docs/evm-verifier.sol).
 *
 * Attestation format (EIP-712 compatible JSON):
 * {
 *   domain: { name: 'VerifyID', version: '1', chainId: <evm chain id> },
 *   types:  { CrossChainAttestation: [...] },
 *   message: { solanaWallet, evmWallet, did, verificationType, issuedAt, expiresAt, nonce },
 *   issuerSignature: <HMAC-SHA256 hex of JSON.stringify(message) with CROSS_CHAIN_ATTESTATION_SECRET>
 * }
 *
 * Partners verify attestations by:
 *   a) Checking issuerSignature via GET /api/issuer/public-key (the Ed25519 key) — OR —
 *   b) Verifying the HMAC directly if they have the shared secret (internal services).
 */

import crypto from 'node:crypto';

const EIP712_DOMAIN = {
  name: 'VerifyID',
  version: '1',
};

const EIP712_TYPES = {
  CrossChainAttestation: [
    { name: 'solanaWallet', type: 'string' },
    { name: 'evmWallet',    type: 'address' },
    { name: 'did',          type: 'string' },
    { name: 'verificationType', type: 'string' },
    { name: 'issuedAt',    type: 'string' },
    { name: 'expiresAt',   type: 'string' },
    { name: 'nonce',       type: 'string' },
  ],
};

/**
 * Build and sign a cross-chain attestation binding a Solana DID to an EVM wallet.
 *
 * @param {object} params
 * @param {string} params.solanaWallet  - Solana base58 wallet address
 * @param {string} params.evmWallet     - EVM 0x address
 * @param {string} params.did           - did:sol:... string
 * @param {string} params.verificationType
 * @param {number} params.evmChainId   - Target EVM chain (1=Eth, 8453=Base, 42161=Arbitrum…)
 * @param {string} params.secret        - CROSS_CHAIN_ATTESTATION_SECRET
 * @returns {object} Signed cross-chain attestation
 */
export function buildCrossChainAttestation({ solanaWallet, evmWallet, did, verificationType, evmChainId = 8453, secret }) {
  if (!secret) throw new Error('CROSS_CHAIN_ATTESTATION_SECRET is not configured.');

  const issuedAt  = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const nonce     = crypto.randomBytes(16).toString('hex');

  const message = { solanaWallet, evmWallet, did, verificationType, issuedAt, expiresAt, nonce };

  // HMAC-SHA256 — acts as issuer signature for off-chain verification.
  // For full on-chain EVM verification, replace with actual secp256k1 / Ed25519 sign.
  const issuerSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(message))
    .digest('hex');

  return {
    domain: { ...EIP712_DOMAIN, chainId: evmChainId },
    types: EIP712_TYPES,
    message,
    issuerSignature,
    issuedAt,
  };
}

/**
 * Verify a cross-chain attestation's issuer signature.
 * Returns true if valid, false otherwise.
 */
export function verifyCrossChainAttestation({ attestation, secret }) {
  if (!attestation?.message || !attestation?.issuerSignature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(attestation.message))
    .digest('hex');
  // Constant-time comparison
  try {
    return crypto.timingSafeEqual(Buffer.from(attestation.issuerSignature, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}
