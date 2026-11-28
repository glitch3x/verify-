# Verify-ID

Decentralized identity, Proof of Humanity, and Soulbound credentials on **Solana**.

## Project Structure

```text
├── src/                        # Frontend (React + Vite + Solana Wallet Adapter)
│   ├── api/verifyApi.js        # REST client for backend API
│   ├── components/             # SolanaProviders (Wallet Standard, WalletConnect), ErrorBoundary
│   ├── config/env.js           # Vite environment config
│   ├── pages/                  # Home, Features, Network, Dashboard, Profile, GateDemo, VerifyCheck, Docs
│   ├── solana/verifyProgram.js # Solana Anchor + SPL Memo transaction builders
│   └── utils/crypto.js         # Client-side SHA-256 commitment hashing
│
├── backend/                    # Backend API (Node.js + Supabase Postgres / SQLite)
│   ├── db/schema.sql           # Postgres schema (credentials, profiles, kyc_attestations, indexed_transactions)
│   ├── db/store.js             # Unified Postgres + Redis / SQLite + Memory data layer
│   ├── app.js                  # HTTP API routes (OTP, Firecrawl, ElevenLabs, Challenges, Profiles, Indexer)
│   ├── crosschain.js           # Signed cross-chain attestation helpers
│   ├── crypto.js               # Ed25519 signature verification & SHA-256 commitments
│   ├── indexer.js              # Solana RPC verifier & WebSocket/polling program indexer
│   ├── integrations.js         # Firecrawl web-proof & ElevenLabs voice TTS integrations
│   ├── issuer.js               # Ed25519 issuer attestation signer
│   ├── oauth.js                # GitHub & Discord OAuth helpers
│   ├── webhooks.js             # HMAC-SHA256 KYC webhook verifier
│   └── server.js               # Entry point (loads .env and starts HTTP server)
│
├── programs/verify_id/         # Solana Smart Contract (Anchor / Rust)
│   ├── Cargo.toml              # Anchor + anchor-spl (Token-2022 NonTransferable SBT)
│   ├── src/lib.rs              # initialize_protocol, issue_credential, update_credential, revoke_credential, assert_verified, issue_sbt
│   ├── examples/gated_vault.rs # Example DeFi CPI / PDA verification
│   └── tests/verify_id.ts      # Anchor program test suite
│
└── packages/                   # Integration SDKs for External Apps
    ├── sdk-react/              # @verify-id/sdk-react (VerifyProvider + useVerify hook)
    └── sdk-node/               # @verify-id/sdk-node (REST client + Express middleware)
```

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and fill in your keys (`DATABASE_URL`, `FIRECRAWL_API_KEY`, `ELEVENLABS_API_KEY`).
2. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
3. Start the backend (`http://localhost:4000`) and frontend (`http://localhost:5173`):
   ```bash
   npm run dev:server
   npm run dev
   ```

## Smart Contract Deployment (Anchor)

```bash
anchor build
anchor deploy --provider.cluster devnet
```

Then set `VITE_PROGRAM_ID` and `VERIFY_ID_PROGRAM_ID` in `.env` to your deployed Program ID.

## Production Hosting

- **Frontend (Vercel):** Framework `Vite`, Install `npm install --legacy-peer-deps`, Build `npm run build`, Output `dist`. Set `VITE_API_URL=https://<render-url>/api`.
- **Backend (Render):** Root Directory `backend` (for fast ~10s installs using `backend/package.json`) or repo root with `npm start`. Set `DATABASE_URL` (Supabase Postgres) and `DATABASE_SSL=true`.
