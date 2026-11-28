# Verify-ID

Decentralized identity, Proof of Humanity, and Soulbound credentials on **Solana**.

## Project Structure

```text
├── frontend/                   # Frontend (React + Vite + Solana Wallet Adapter)
│   ├── index.html
│   ├── public/
│   ├── vite.config.js          # Outputs production bundle to ../dist
│   └── src/
│       ├── api/verifyApi.js    # REST client for backend API
│       ├── components/         # SolanaProviders, ErrorBoundary
│       ├── config/env.js       # Vite environment config
│       ├── pages/              # Home, Features, Network, Dashboard, Profile, GateDemo, VerifyCheck, Docs
│       ├── solana/verifyProgram.js
│       └── utils/crypto.js     # Client-side SHA-256 commitment hashing
│
├── backend/                    # Backend API (Node.js + Supabase Postgres / SQLite)
│   ├── db/schema.sql           # Postgres schema
│   ├── db/store.js             # Unified Postgres + Redis / SQLite + Memory data layer
│   ├── app.js                  # HTTP API routes
│   ├── crosschain.js           # Signed cross-chain attestation helpers
│   ├── crypto.js               # Ed25519 signature verification & SHA-256 commitments
│   ├── indexer.js              # Solana RPC verifier & WebSocket/polling program indexer
│   ├── integrations.js         # Firecrawl & ElevenLabs integrations
│   ├── issuer.js               # Ed25519 issuer attestation signer
│   ├── oauth.js                # GitHub & Discord OAuth helpers
│   ├── webhooks.js             # HMAC-SHA256 KYC webhook verifier
│   ├── package.json            # Minimal backend-only dependencies for Render
│   └── server.js               # Entry point (loads .env and starts HTTP server)
│
├── smart-contract/             # Solana Smart Contract (Anchor / Rust)
│   ├── Anchor.toml
│   ├── Cargo.toml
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
