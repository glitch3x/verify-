# Verify-ID — Reusable Decentralized Identity & Proof of Humanity on Solana

> **Verify Once. Trusted Everywhere.**  
> Privacy-preserving identity commitments, Sybil-resistant nullifiers, and non-transferable Token-2022 Soulbound credentials built on **Solana**.

---

## Live Solana Devnet Deployment

| Resource | Address / Link |
| --- | --- |
| **Network** | Solana Devnet |
| **Program ID** | `8Fu5G9CZg327MuGpBeMtfXT9dvtzrjSVZ8KfhKgp99U1` |
| **Solana Explorer** | [View Program on Devnet Explorer](https://explorer.solana.com/address/8Fu5G9CZg327MuGpBeMtfXT9dvtzrjSVZ8KfhKgp99U1?cluster=devnet) |
| **Protocol Config PDA** | `7oRFuseL3VBMXEnPnPC83SAZv5qkgZM41kmek3BVKq7S` |
| **Anchor IDL** | [`smart-contract/idl/verify_id.json`](./smart-contract/idl/verify_id.json) |
| **Smart Contract Source** | [`smart-contract/programs/verify_id/src/lib.rs`](./smart-contract/programs/verify_id/src/lib.rs) |

---

## Why Verify-ID Exists

### The Problem
1. **Repeated Onboarding & Data Leaks:** Every time a user joins a new exchange, launchpad, or regulated DeFi app, they are forced to upload their personal data again—spreading sensitive information across dozens of centralized databases.
2. **Sybil & Bot Attacks:** Airdrops, DAOs, and token launches are routinely drained by bots spinning up hundreds of wallets per person because a public key alone proves nothing about humanity or uniqueness.

### The Solution
**Verify-ID** turns your Solana wallet into a **reusable, privacy-first digital passport**:
- **Zero Personal Data Exposed:** Raw inputs (selfie frames, emails, handles) are hashed locally into SHA-256 commitments. Only cryptographic commitments, expiry timestamps, and verification flags are attested.
- **1 Human = 1 Identity (Sybil Resistance):** Every attestation locks a deterministic `NullifierRecord` PDA on-chain and in Postgres, preventing the same email, website, or face commitment from verifying multiple wallets.
- **Token-2022 Soulbound Badges (SBT):** Verified users can mint a non-transferable SPL Token-2022 badge bound to their wallet alongside their `CredentialRecord` PDA.
- **Instant Revocation & Expiry:** Users can revoke any credential in one click from `/dashboard`—and every integrated dApp or API consumer sees the revocation immediately.

---

## Core Product Features

- **Proof of Humanity (Face + Voice):** Local webcam face liveness capture (hashed in-browser, never uploaded) paired with **ElevenLabs** voice-guided instructions.
- **Social & Web Ownership Proof:**
  - **Firecrawl Web Proof:** Live-crawls a user's website or GitHub profile to verify developer/creator ownership.
  - **Email & Social OTP:** Server-verified OTP codes with duplicate-identity nullifier checks.
- **On-Chain Asset Verification:** Queries live Solana RPC balances before signing a threshold commitment.
- **Identity Dashboard (`/dashboard`):** Inspect active/revoked/expired DIDs, **Anchor On-Chain**, **Mint SBT Badge**, export signed JSON credentials, generate Proof QR badges, or revoke credentials.
- **Shareable Web3 Passport (`/profile` & `/u/<wallet>`):** Wallet-signed **Display Name**, **Bio**, and **Primary Badge** stored in Supabase Postgres.
- **Partner Gate Demo (`/gate`):** Live interactive **Airdrop Claim** and **DAO 1-Human-1-Vote** playground showing how external Solana apps block bots and unlock verified wallets.
- **Public Verifier (`/verify-check`) & Network Telemetry (`/network`):** Real-time DID/wallet lookup and live Solana indexer stats.

---

## Ecosystem Stack

- **Solana & Anchor:** Sub-second `CredentialRecord` PDAs, `NullifierRecord` Sybil locks, CPI verification (`assert_verified`), and Token-2022 NonTransferable SBTs.
- **Supabase (PostgreSQL):** Persistent storage for credentials, Sybil nullifiers, indexed transactions, and wallet-signed profiles.
- **Firecrawl:** Live web and GitHub ownership verification.
- **ElevenLabs:** Spoken voice guidance and accessibility audio for liveness checks.

---

## How External Platforms Integrate & Sync

1. **Solana Smart Contracts & DeFi (Zero-API On-Chain):**
   Read the user's `CredentialRecord` PDA (`seeds = [b"verify_id", wallet, &[type]]`) or invoke `assert_verified` via CPI against `8Fu5G9CZg327MuGpBeMtfXT9dvtzrjSVZ8KfhKgp99U1`.
2. **React / Web3 Frontends (`@verify-id/sdk-react`):**
   ```jsx
   const { verified } = await checkStatus(wallet.publicKey.toBase58());
   if (!verified) await verify({ verificationType: 'Proof of Humanity' });
   ```
3. **Exchanges & Backend APIs (`@verify-id/sdk-node` / REST):**
   Query `GET /api/verify/status/:walletAddress` or verify exported JSON credentials offline against `GET /api/issuer/public-key`.

---

## Project Structure

```text
├── frontend/                   # React + Vite + Solana Wallet Adapter
│   ├── index.html
│   ├── public/
│   ├── vite.config.js          # Outputs production bundle to ../dist
│   └── src/
│       ├── api/verifyApi.js    # REST client for backend API
│       ├── components/         # SolanaProviders (Wallet Standard, WalletConnect, Mobile), ErrorBoundary
│       ├── config/env.js       # Vite environment config (defaults to Devnet Program ID)
│       ├── pages/              # Home, Features, Network, Dashboard, Profile, GateDemo, VerifyCheck, Docs
│       ├── solana/verifyProgram.js # Anchor issue/update/init & Token-2022 SBT transaction builders
│       └── utils/crypto.js     # Client-side SHA-256 commitment hashing
│
├── backend/                    # Node.js API + Supabase Postgres / SQLite + Solana Indexer
│   ├── db/schema.sql           # Postgres schema (credentials, profiles, kyc_attestations, indexed_transactions)
│   ├── db/store.js             # Unified Postgres + Redis / SQLite + Memory data layer
│   ├── app.js                  # HTTP API routes (OTP, Firecrawl, ElevenLabs, Challenges, Profiles, Indexer)
│   ├── crosschain.js           # Signed cross-chain attestation helpers
│   ├── crypto.js               # Ed25519 signature verification & SHA-256 commitments
│   ├── indexer.js              # Solana RPC verifier & WebSocket/polling program indexer
│   ├── integrations.js         # Firecrawl & ElevenLabs integrations
│   ├── issuer.js               # Ed25519 issuer attestation signer
│   ├── oauth.js                # GitHub & Discord OAuth helpers
│   ├── webhooks.js             # HMAC-SHA256 KYC webhook verifier
│   ├── package.json            # Lightweight backend-only dependencies
│   └── server.js               # Entry point (loads .env and starts HTTP server)
│
├── smart-contract/             # Anchor / Rust Solana Program
│   ├── Anchor.toml
│   ├── Cargo.toml
│   ├── idl/verify_id.json      # Deployed Devnet IDL
│   └── programs/verify_id/
│       ├── Cargo.toml
│       ├── src/lib.rs          # Anchor program + Token-2022 NonTransferable SBT
│       ├── examples/gated_vault.rs
│       └── tests/verify_id.ts
│
└── packages/                   # Integration SDKs for External Apps
    ├── sdk-react/              # @verify-id/sdk-react (VerifyProvider + useVerify hook)
    └── sdk-node/               # @verify-id/sdk-node (REST client + Express middleware)
```

---

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and add your keys (`DATABASE_URL`, `FIRECRAWL_API_KEY`, `ELEVENLABS_API_KEY`).
2. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
3. Run the backend (`http://localhost:4000`) and frontend (`http://localhost:5173`):
   ```bash
   npm run dev:server
   npm run dev
   ```

## Production Hosting

- **Frontend (Vercel):** Framework `Vite`, Install `npm install --legacy-peer-deps`, Build `npm run build`, Output `dist`. Set `VITE_API_URL=https://<your-render-url>/api`.
- **Backend (Render):** Start command `npm start` (or Root Directory `backend`). Set `DATABASE_URL` (Supabase Postgres), `DATABASE_SSL=true`, `FIRECRAWL_API_KEY`, and `ELEVENLABS_API_KEY`.
