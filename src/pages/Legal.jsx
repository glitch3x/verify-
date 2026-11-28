import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, FileText } from 'lucide-react';

const POLICIES = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: November 2026',
    sections: [
      {
        heading: '1. Local-First Hashing (Zero Raw PII)',
        body: 'Verify-ID computes SHA-256 commitments directly in your browser before issuing a challenge. Raw social identifiers, document references, and biometric liveness checks are never uploaded to our backend or written on-chain.',
      },
      {
        heading: '2. Public On-Chain & Registry Data',
        body: 'Issued credentials store only your Solana public key, verification category, public claim label, cryptographic commitment hash, issuance/expiry timestamps, and revocation status.',
      },
      {
        heading: '3. Wallet Custody & Revocation',
        body: 'You maintain full custody of your Solana keypair. You can revoke any active Verify-ID credential from the Identity Dashboard at any time by signing a revocation challenge.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: November 2026',
    sections: [
      {
        heading: '1. Protocol Usage',
        body: 'Verify-ID provides decentralized identity attestation tooling on Solana. You are responsible for safeguarding the private keys associated with your connected Solana wallet.',
      },
      {
        heading: '2. Credential Validity & Expiration',
        body: 'KYC attestations are valid for 90 days and Social/Asset attestations are valid for 365 days unless revoked earlier by the owning wallet or protocol authority.',
      },
      {
        heading: '3. Network Fees & Availability',
        body: 'When interacting with Solana Devnet or Mainnet RPCs, standard network transaction fees apply and are paid directly to Solana validators.',
      },
    ],
  },
};

const Legal = ({ type = 'privacy' }) => {
  const doc = POLICIES[type] || POLICIES.privacy;
  const Icon = type === 'privacy' ? Shield : FileText;

  return (
    <div className="page-content" style={{ maxWidth: '880px', margin: '0 auto', padding: '150px 24px 120px' }}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '12px' }}>
          <Icon size={36} color="var(--primary-teal)" />
          <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3.2rem)' }}>{doc.title}</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '36px', fontWeight: 600 }}>{doc.updated}</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {doc.sections.map((section) => (
            <div key={section.heading} className="neobrutal-card">
              <h3 style={{ marginBottom: '12px' }}>{section.heading}</h3>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{section.body}</p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: '36px' }}>
          <Link to="/" className="neobrutal-btn primary" style={{ textDecoration: 'none' }}>
            Back to Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

export default Legal;
