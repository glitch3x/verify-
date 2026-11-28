import { useState } from 'react';
import { motion } from 'framer-motion';
import { Code, Terminal, Shield, Cpu, Layers, Copy, Check } from 'lucide-react';

const DOC_SECTIONS = {
  introduction: {
    title: 'Introduction',
    subtitle: 'Decentralized, zero-knowledge identity credentials anchored on Solana.',
    cards: [
      {
        heading: 'What is Verify-ID?',
        icon: Shield,
        color: 'var(--primary-teal)',
        body: 'Verify-ID lets users prove humanity, KYC status, or wallet ownership without leaking personal data. Credentials are bound to a Solana wallet as Soulbound DIDs.',
      },
      {
        heading: 'Core Workflow',
        icon: Layers,
        color: 'var(--primary-purple)',
        body: '1) Connect Solana wallet  2) Complete Social, KYC, or Asset proof locally  3) Sign cryptographic challenge  4) Anchor non-transferable DID receipt.',
      },
    ],
  },
  'quick-start': {
    title: 'Quick Start',
    subtitle: 'Integrate Verify-ID across React dApps, Node/mobile backends, and Solana programs.',
    cards: [
      {
        heading: 'Packages in this Monorepo',
        icon: Terminal,
        color: 'var(--primary-teal)',
        code: `packages/sdk-react  -> @verify-id/sdk-react (VerifyProvider, useVerify)
packages/sdk-node   -> @verify-id/sdk-node  (createVerifyIdClient, requireVerifiedWallet)
programs/verify_id  -> Anchor PDA program  (assert_verified, CredentialRecord::is_active)`,
      },
      {
        heading: 'Quick Usage (React dApp)',
        icon: Code,
        color: 'var(--primary-purple)',
        code: `import { VerifyProvider, useVerify } from '@verify-id/sdk-react';

const MyApp = ({ walletAddress }) => {
  const { verify, credential } = useVerify();

  return (
    <button onClick={() => verify(walletAddress, { verificationType: 'Social Proof' })}>
      {credential ? credential.did : 'Verify with Verify-ID'}
    </button>
  );
};`,
      },
    ],
  },
  'security-model': {
    title: 'Security Model',
    subtitle: 'End-to-end local commitment generation with Ed25519 issuer signatures and revocation.',
    cards: [
      {
        heading: 'Zero Raw Data Storage',
        icon: Shield,
        color: 'var(--primary-teal)',
        body: 'Personal attributes are hashed client-side using SHA-256 commitments before requesting a challenge. Every issued credential is also signed by the protocol Ed25519 issuer key for offline verification.',
      },
    ],
  },
  'react-sdk': {
    title: 'React SDK (@verify-id/sdk-react)',
    subtitle: 'Check status via REST or on-chain PDA, and open a popup/redirect verification flow.',
    cards: [
      {
        heading: 'Provider & Hook',
        icon: Code,
        color: 'var(--primary-purple)',
        code: `<VerifyProvider
  apiUrl="http://localhost:4000/api"
  verifyAppUrl="http://localhost:5173"
  programId="Ver1fy1D11111111111111111111111111111111111"
>
  <App />
</VerifyProvider>`,
      },
    ],
  },
  'node-api': {
    title: 'Node.js SDK & REST API',
    subtitle: 'Verify wallets, resolve DIDs, or validate issuer signatures offline from any backend.',
    cards: [
      {
        heading: '@verify-id/sdk-node',
        icon: Terminal,
        color: 'var(--primary-teal)',
        code: `import { createVerifyIdClient, requireVerifiedWallet } from '@verify-id/sdk-node';

const client = createVerifyIdClient({ apiUrl: 'http://localhost:4000/api' });
const status = await client.verifyWallet(walletAddress);
const offline = await client.verifyOfflineCredential(exportedCredential);`,
      },
      {
        heading: 'REST Endpoints',
        icon: Code,
        color: 'var(--primary-purple)',
        code: `GET  /api/verify/status/:wallet -> active credentials for wallet
GET  /api/verify/did/:did       -> resolve single DID status
GET  /api/issuer/public-key     -> Ed25519 key for offline verification
POST /api/verify/challenge      -> request single-use challenge
POST /api/verify/submit         -> verify Ed25519 signature & issue DID
POST /api/verify/confirm-tx     -> confirm Solana on-chain tx signature
POST /api/verify/revoke         -> revoke DID with signed wallet proof`,
      },
    ],
  },
  'smart-contracts': {
    title: 'Smart Contracts (Anchor)',
    subtitle: 'Permissionless Solana PDA validation for DeFi protocols with zero API calls.',
    cards: [
      {
        heading: 'Direct PDA & CPI Gate (Rust)',
        icon: Cpu,
        color: 'var(--primary-purple)',
        code: `#[account(
  seeds = [b"verify_id", user.key().as_ref(), &[1u8]], // 0=Social, 1=KYC, 2=Asset
  seeds::program = verify_id::ID,
  bump = credential.bump,
  constraint = credential.is_active(Clock::get()?.unix_timestamp)
)]
pub credential: Account<'info, verify_id::CredentialRecord>,`,
      },
    ],
  },
  'zk-proofs': {
    title: 'ZK-Proofs',
    subtitle: 'Predicate proofs for age, jurisdiction, and asset thresholds.',
    cards: [
      {
        heading: 'Predicate Verification',
        icon: Shield,
        color: 'var(--primary-teal)',
        body: 'Verify boolean claims such as age >= 18 or SOL balance >= threshold without disclosing raw documents or full wallet history.',
      },
    ],
  },
  governance: {
    title: 'Governance',
    subtitle: 'Decentralized verifier node registry and parameter voting.',
    cards: [
      {
        heading: 'Verifier Staking & Slashing',
        icon: Layers,
        color: 'var(--primary-purple)',
        body: 'Verifier nodes stake collateral to attest proofs and face automated slashing for malformed or fraudulent attestations.',
      },
    ],
  },
};

const NAV_GROUPS = [
  {
    title: 'GETTING STARTED',
    items: [
      { id: 'introduction', label: 'Introduction' },
      { id: 'quick-start', label: 'Quick Start' },
      { id: 'security-model', label: 'Security Model' },
    ],
  },
  {
    title: 'INTEGRATION',
    items: [
      { id: 'react-sdk', label: 'React SDK' },
      { id: 'node-api', label: 'Node.js API' },
      { id: 'smart-contracts', label: 'Smart Contracts' },
    ],
  },
  {
    title: 'PROTOCOLS',
    items: [
      { id: 'zk-proofs', label: 'ZK-Proofs' },
      { id: 'governance', label: 'Governance' },
    ],
  },
];

const Docs = () => {
  const [activeDoc, setActiveDoc] = useState('quick-start');
  const [copiedCode, setCopiedCode] = useState('');
  const section = DOC_SECTIONS[activeDoc];

  const handleCopyCode = async (heading, code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(heading);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch {
      setCopiedCode('');
    }
  };

  return (
    <div className="page-content docs-layout">
      <aside className="docs-sidebar">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="docs-nav-group">
            <h4>{group.title}</h4>
            {group.items.map((item) => (
              <button
                key={item.id}
                className={`docs-nav-btn ${activeDoc === item.id ? 'active' : ''}`}
                onClick={() => setActiveDoc(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ))}
      </aside>

      <main className="docs-main">
        <motion.div
          key={activeDoc}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
        >
          <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.5rem)', marginBottom: '16px' }}>{section.title}</h1>
          <p className="hero-description" style={{ textAlign: 'left', margin: '0 0 40px' }}>
            {section.subtitle}
          </p>

          {section.cards.map((card) => {
            const Icon = card.icon;
            const isCopied = copiedCode === card.heading;
            return (
              <div key={card.heading} className="neobrutal-card" style={{ marginBottom: '32px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', gap: '12px' }}>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <Icon size={24} color={card.color} /> {card.heading}
                  </h3>
                  {card.code && (
                    <button
                      className="neobrutal-btn"
                      style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                      onClick={() => handleCopyCode(card.heading, card.code)}
                    >
                      {isCopied ? <Check size={14} /> : <Copy size={14} />}
                      {isCopied ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                {card.body && <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{card.body}</p>}
                {card.code && <pre className="code-block">{card.code}</pre>}
              </div>
            );
          })}
        </motion.div>
      </main>
    </div>
  );
};

export default Docs;
