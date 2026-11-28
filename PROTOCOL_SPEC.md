# Verify-ID Protocol & Cryptography Specification

This document defines the canonical architecture shared by the Verify-ID frontend, verification API, and upcoming Solana Anchor smart contract.

## 1. On-Chain Identity Storage Format
- **Primary Record**: Solana Anchor PDA derived with:
  `seeds = [b"verify_id", wallet_authority.key().as_ref(), &[verification_type_code]]`
- **Soulbound Credential Option**: Optional **Token-2022 NonTransferable** mint (`spl_token_2022::extension::non_transferable`) issued to the verified wallet's Associated Token Account (ATA) so external dApps can check token-gated access directly.
- **Stored On-Chain Fields (Zero PII)**:
  - `authority: Pubkey` (owner wallet)
  - `issuer: Pubkey` (attesting verifier authority)
  - `verification_type: u8` (`0 = SocialProof`, `1 = KycIdentity`, `2 = AssetThreshold`)
  - `commitment: [u8; 32]` (salted SHA-256 commitment generated client-side)
  - `nullifier: [u8; 32]` (sybil-resistance hash preventing duplicate claims)
  - `issued_at: i64` / `expires_at: i64`
  - `revoked: bool`

## 2. Privacy & Proof Model
- **Option A (Active MVP Architecture)**:
  - Sensitive user inputs (social handles, KYC document references) are hashed **client-side** via SHA-256 (`src/utils/crypto.js`) before any network request.
  - The backend (`backend/app.js`) binds the `claimSummary` and `proofCommitment` into a single-use challenge message signed by the user's Solana keypair (`Ed25519`).
  - No raw documents, biometrics, or unhashed identifiers are persisted.
- **Option B (Phase 2 Upgrade Path — True ZK)**:
  - Client-side Noir/Circom Groth16 proofs for predicate assertions (`age >= 18`, `sol_balance >= threshold`, unique humanity nullifier) verified by a Solana Groth16 verifier instruction.

## 3. Expiry & Revocation Rules
- **Validity Windows**:
  - `Real Identity (KYC)`: **90 days** from issuance.
  - `Social Proof` & `Asset Verification`: **365 days** from issuance.
- **Revocation**:
  - The credential owner (`authority`) can revoke any active DID at any time by signing a `Verify-ID Credential Revocation` challenge (`POST /api/verify/revoke` off-chain, `revoke_credential` instruction on-chain).
  - Revoked and expired credentials fail public verification (`GET /api/verify/did/:did` returns `valid: false`).
