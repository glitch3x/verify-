import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { Globe, Mail, Link as LinkIcon, Shield, X, Menu } from 'lucide-react';
import './App.css';

import { ENABLE_DEMO, VERIFY_ID_PROGRAM_ID } from './config/env';
import { SolanaProviders } from './components/SolanaProviders';
import { ErrorBoundary } from './components/ErrorBoundary';
import { uint8ArrayToBase64 } from './utils/crypto';
import { anchorCredentialOnChain, mintSbtOnChain } from './solana/verifyProgram';
import {
  requestChallenge,
  submitVerification,
  confirmOnChainTx,
  revokeCredential,
  fetchVerificationStatus,
  updateProfile,
} from './api/verifyApi';

const Home = lazy(() => import('./pages/Home'));
const Features = lazy(() => import('./pages/Features'));
const Network = lazy(() => import('./pages/Network'));
const Docs = lazy(() => import('./pages/Docs'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Profile = lazy(() => import('./pages/Profile'));
const GateDemo = lazy(() => import('./pages/GateDemo'));
const VerifyCheck = lazy(() => import('./pages/VerifyCheck'));
const Legal = lazy(() => import('./pages/Legal'));
const NotFound = lazy(() => import('./pages/NotFound'));

const DEMO_WALLET_ADDRESS = '7xKXp3vR8qN2wT5mL9yB4cF6dH1jA3sE8uV2zP9mQp11';

const ScrollHandler = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace('#', '');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [pathname, hash]);

  return null;
};

const Navbar = ({ walletConnected, walletAddress, isDemoWallet, handleConnect, handleDisconnect }) => {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const shortAddress = walletAddress
    ? `${walletAddress.slice(0, 4)}...${walletAddress.slice(-4)}`
    : '';

  return (
    <motion.nav
      initial={{ y: -100, x: '-50%' }}
      animate={{ y: 0, x: '-50%' }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className="navbar"
    >
      <Link to="/" className="logo-container" style={{ textDecoration: 'none' }} onClick={() => setMobileMenuOpen(false)}>
        <div className="logo-scanner">
          <Shield
            size={24}
            color="var(--primary-teal)"
            style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}
          />
        </div>
        <span className="logo">Verify-ID</span>
      </Link>

      <div className={`nav-links ${mobileMenuOpen ? 'open' : ''}`}>
        <Link
          to="/features"
          className={`nav-link ${location.pathname === '/features' ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          Features
        </Link>
        <Link
          to="/network"
          className={`nav-link ${location.pathname === '/network' ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          Network
        </Link>
        <Link
          to="/dashboard"
          className={`nav-link ${location.pathname === '/dashboard' ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          Dashboard
        </Link>
        <Link
          to="/profile"
          className={`nav-link ${location.pathname.startsWith('/profile') || location.pathname.startsWith('/u/') ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          Profile
        </Link>
        <Link
          to="/verify-check"
          className={`nav-link ${location.pathname === '/verify-check' ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          Verifier
        </Link>
        <Link
          to="/gate"
          className={`nav-link ${location.pathname === '/gate' ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          Gate Demo
        </Link>
        <Link
          to="/docs"
          className={`nav-link ${location.pathname === '/docs' ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(false)}
        >
          Docs
        </Link>
      </div>

      <div className="nav-actions">
        {walletConnected ? (
          <button
            className="neobrutal-btn secondary"
            onClick={handleDisconnect}
            title="Click to disconnect wallet"
          >
            {isDemoWallet ? `Demo: ${shortAddress}` : shortAddress}
          </button>
        ) : (
          <button className="neobrutal-btn" onClick={handleConnect}>
            Connect Wallet
          </button>
        )}
        <button
          className="mobile-menu-btn"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
    </motion.nav>
  );
};

const Footer = () => {
  const navigate = useNavigate();

  const handleGetStarted = () => {
    navigate('/#verify');
    setTimeout(() => {
      document.getElementById('verify')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  return (
    <footer className="rich-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link to="/" className="logo" style={{ color: '#fff', fontSize: '2.5rem', marginBottom: '16px', display: 'inline-block' }}>
            Verify-ID
          </Link>
          <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '32px', fontSize: '1.1rem' }}>
            Secure, private, and decentralized identity verification infrastructure. Verify once, trusted everywhere across the entire ecosystem.
          </p>
          <button className="neobrutal-btn primary" style={{ marginBottom: '40px' }} onClick={handleGetStarted}>
            Get Started
          </button>
          <div className="social-links">
            <button
              className="social-icon"
              aria-label="Network Explorer"
              title="Explore Verify-ID Network"
              onClick={() => navigate('/network')}
            >
              <Globe size={20} />
            </button>
            <button
              className="social-icon"
              aria-label="Public Verifier"
              title="Verify a DID or Wallet"
              onClick={() => navigate('/verify-check')}
            >
              <LinkIcon size={20} />
            </button>
            <a
              className="social-icon"
              href="mailto:verify-id@solana.com"
              aria-label="Email Verify-ID"
              title="Email verify-id@solana.com"
            >
              <Mail size={20} />
            </a>
          </div>
        </div>

        <div className="footer-links">
          <h4 style={{ color: '#fff', marginBottom: '24px' }}>Quick Links</h4>
          <div className="link-column">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/profile">Identity Profile</Link>
            <Link to="/gate">Partner Gate Demo</Link>
            <Link to="/verify-check">Public Verifier</Link>
            <Link to="/network">Network Stats</Link>
            <Link to="/features">Features</Link>
            <Link to="/#faq">FAQs</Link>
            <Link to="/docs">Documentation</Link>
          </div>
        </div>

        <div className="footer-contact">
          <h4 style={{ color: '#fff', marginBottom: '24px' }}>Get in Touch</h4>
          <div className="contact-item">
            <Mail size={18} color="var(--primary-teal)" />
            <span>verify-id@solana.com</span>
          </div>
          <div className="contact-item" style={{ marginTop: '20px' }}>
            <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--primary-teal)' }} />
            <span>Built on Solana</span>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© 2026 Verify-ID. All rights reserved.</p>
        <div style={{ display: 'flex', gap: '24px' }}>
          <Link to="/privacy" style={{ color: 'inherit', textDecoration: 'none' }}>
            Privacy Policy
          </Link>
          <Link to="/terms" style={{ color: 'inherit', textDecoration: 'none' }}>
            Terms of Service
          </Link>
        </div>
      </div>
    </footer>
  );
};

export function AppShell() {
  const { connection } = useConnection();
  const { publicKey, connected, disconnect, signMessage, sendTransaction } = useWallet();
  const { setVisible } = useWalletModal();

  const initialParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const requestedType = initialParams?.get('type');
  const returnTo = initialParams?.get('returnTo') || '';
  const isPopupMode = initialParams?.get('popup') === '1';

  const [demoConnected, setDemoConnected] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [step, setStep] = useState(1);
  const [verificationType, setVerificationType] = useState(
    ['Social Proof', 'Proof of Humanity', 'Real Identity (KYC)', 'Asset Verification'].includes(requestedType)
      ? requestedType
      : 'Social Proof',
  );
  const [verificationReceipt, setVerificationReceipt] = useState(null);
  const [existingCredentials, setExistingCredentials] = useState([]);
  const [verifyError, setVerifyError] = useState('');

  const isRealWallet = connected && Boolean(publicKey);
  const walletConnected = isRealWallet || (ENABLE_DEMO && demoConnected);
  const walletAddress = isRealWallet
    ? publicKey.toBase58()
    : ENABLE_DEMO && demoConnected
      ? DEMO_WALLET_ADDRESS
      : '';

  const refreshCredentials = useCallback(async () => {
    if (!walletAddress) return;
    try {
      const data = await fetchVerificationStatus(walletAddress);
      setExistingCredentials(data.credentials || []);
    } catch {
      setExistingCredentials([]);
    }
  }, [walletAddress]);

  useEffect(() => {
    if (!walletAddress) return;
    let active = true;
    fetchVerificationStatus(walletAddress)
      .then((data) => {
        if (active) setExistingCredentials(data.credentials || []);
      })
      .catch(() => {
        if (active) setExistingCredentials([]);
      });
    return () => {
      active = false;
    };
  }, [walletAddress]);

  const activeCredentials = walletAddress ? existingCredentials : [];

  const handleConnect = () => {
    setVerifyError('');
    setVisible(true);
  };

  const handleConnectDemo = () => {
    if (!ENABLE_DEMO) return;
    setVerifyError('');
    setDemoConnected(true);
  };

  const handleDisconnect = async () => {
    if (isRealWallet) {
      await disconnect();
    }
    setDemoConnected(false);
    setVerifying(false);
    setStep(1);
    setVerificationReceipt(null);
    setExistingCredentials([]);
    setVerifyError('');
  };

  const startVerification = async ({ claimSummary, proofCommitment, nullifier } = {}) => {
    if (verifying || !walletAddress) return;
    setVerifying(true);
    setVerifyError('');
    setVerificationReceipt(null);
    setStep(2);

    try {
      const challenge = await requestChallenge({
        walletAddress,
        verificationType,
        claimSummary,
        proofCommitment,
        nullifier,
      });
      let signatureBase64 = '';
      let mode = 'demo';

      if (isRealWallet) {
        if (typeof signMessage !== 'function') {
          throw new Error('Connected wallet does not support message signing.');
        }
        const messageBytes = new TextEncoder().encode(challenge.message);
        const signatureBytes = await signMessage(messageBytes);
        signatureBase64 = uint8ArrayToBase64(signatureBytes);
        mode = 'ed25519';
      }

      setStep(3);
      const { credential } = await submitVerification({
        walletAddress,
        challengeId: challenge.challengeId,
        signatureBase64,
        mode,
      });

      setVerificationReceipt({
        did: credential.did,
        type: credential.type,
        claimSummary: credential.claimSummary,
        mode: credential.mode,
        timestamp: new Date(credential.issuedAt).toLocaleTimeString(),
        txSignature: credential.txSignature,
      });
      setExistingCredentials((prev) => [...prev, credential]);
      setStep(4);

      if (returnTo && isPopupMode && window.opener) {
        try {
          const targetOrigin = new URL(returnTo).origin;
          window.opener.postMessage({ type: 'VERIFY_ID_ISSUED', credential }, targetOrigin);
        } catch {
          // Ignore malformed returnTo URL
        }
      }
    } catch (err) {
      const msg = err?.message || 'Verification failed.';
      if (ENABLE_DEMO && !isRealWallet && msg.includes('Failed to fetch')) {
        setStep(3);
        setTimeout(() => {
          setVerificationReceipt({
            did: `did:sol:devnet:${walletAddress.slice(0, 8)}:offline`,
            type: verificationType,
            claimSummary: claimSummary || verificationType,
            mode: 'offline-preview',
            timestamp: new Date().toLocaleTimeString(),
            txSignature: 'local-preview',
          });
          setStep(4);
          setVerifying(false);
        }, 800);
        return;
      }
      setVerifyError(msg);
      setStep(1);
    } finally {
      setVerifying(false);
    }
  };

  const handleRevokeCredential = async (did) => {
    if (!walletAddress) throw new Error('Connect your wallet first.');
    const challenge = await requestChallenge({
      walletAddress,
      action: 'revoke',
      did,
    });

    let signatureBase64 = '';
    let mode = 'demo';
    if (isRealWallet) {
      if (typeof signMessage !== 'function') {
        throw new Error('Connected wallet does not support message signing.');
      }
      const sigBytes = await signMessage(new TextEncoder().encode(challenge.message));
      signatureBase64 = uint8ArrayToBase64(sigBytes);
      mode = 'ed25519';
    }

    const { credential } = await revokeCredential({
      walletAddress,
      did,
      challengeId: challenge.challengeId,
      signatureBase64,
      mode,
    });

    setExistingCredentials((prev) => prev.map((c) => (c.did === did ? credential : c)));
  };

  const handleUpdateProfile = async ({ displayName, bio, primaryBadge }) => {
    if (!walletAddress) throw new Error('Connect your wallet first.');
    const challenge = await requestChallenge({
      walletAddress,
      action: 'profile',
      claimSummary: `${displayName || 'Unnamed'} (${primaryBadge || 'Default'})`,
    });

    let signatureBase64 = '';
    let mode = 'demo';
    if (isRealWallet) {
      if (typeof signMessage !== 'function') {
        throw new Error('Connected wallet does not support message signing.');
      }
      const sigBytes = await signMessage(new TextEncoder().encode(challenge.message));
      signatureBase64 = uint8ArrayToBase64(sigBytes);
      mode = 'ed25519';
    }

    const { profile } = await updateProfile({
      walletAddress,
      displayName,
      bio,
      primaryBadge,
      challengeId: challenge.challengeId,
      signatureBase64,
      mode,
    });

    return profile;
  };

  const handleAnchorCredential = async (credential) => {
    if (!isRealWallet || !publicKey) {
      throw new Error('Connect a real Solana wallet to anchor transactions on-chain.');
    }
    const { txSignature } = await anchorCredentialOnChain({
      connection,
      sendTransaction,
      publicKey,
      credential,
      programId: VERIFY_ID_PROGRAM_ID,
    });
    const { credential: updated } = await confirmOnChainTx({
      did: credential.did,
      walletAddress,
      txSignature,
    });
    setExistingCredentials((prev) => prev.map((c) => (c.did === credential.did ? updated : c)));
    return updated;
  };

  const handleMintSbt = async (credential) => {
    if (!isRealWallet || !publicKey) {
      throw new Error('Connect a real Solana wallet to mint your Token-2022 SBT.');
    }
    return mintSbtOnChain({
      connection,
      sendTransaction,
      publicKey,
      credential,
      programId: VERIFY_ID_PROGRAM_ID,
    });
  };

  return (
    <Router>
      <ScrollHandler />
      <div className="app-container">
        <Navbar
          walletConnected={walletConnected}
          walletAddress={walletAddress}
          isDemoWallet={!isRealWallet && demoConnected}
          handleConnect={handleConnect}
          handleDisconnect={handleDisconnect}
        />

        <Suspense
          fallback={
            <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: '140px' }}>
              <p style={{ fontWeight: 700 }}>Loading...</p>
            </div>
          }
        >
          <Routes>
            <Route
              path="/"
              element={
                <Home
                  walletConnected={walletConnected}
                  walletAddress={walletAddress}
                  isRealWallet={isRealWallet}
                  enableDemo={ENABLE_DEMO}
                  handleConnect={handleConnect}
                  handleConnectDemo={handleConnectDemo}
                  verifying={verifying}
                  step={step}
                  setStep={setStep}
                  verificationType={verificationType}
                  setVerificationType={setVerificationType}
                  verificationReceipt={verificationReceipt}
                  existingCredentials={activeCredentials}
                  verifyError={verifyError}
                  returnTo={returnTo}
                  startVerification={startVerification}
                />
              }
            />
            <Route path="/features" element={<Features />} />
            <Route path="/network" element={<Network />} />
            <Route path="/docs" element={<Docs />} />
            <Route
              path="/dashboard"
              element={
                <Dashboard
                  walletConnected={walletConnected}
                  walletAddress={walletAddress}
                  isRealWallet={isRealWallet}
                  enableDemo={ENABLE_DEMO}
                  handleConnect={handleConnect}
                  handleConnectDemo={handleConnectDemo}
                  existingCredentials={activeCredentials}
                  onRevokeCredential={handleRevokeCredential}
                  onAnchorCredential={handleAnchorCredential}
                  onMintSbt={handleMintSbt}
                  onRefreshCredentials={refreshCredentials}
                />
              }
            />
            <Route
              path="/profile"
              element={
                <Profile
                  walletConnected={walletConnected}
                  walletAddress={walletAddress}
                  handleConnect={handleConnect}
                  onUpdateProfile={handleUpdateProfile}
                />
              }
            />
            <Route
              path="/profile/:walletAddress"
              element={
                <Profile
                  walletConnected={walletConnected}
                  walletAddress={walletAddress}
                  handleConnect={handleConnect}
                  onUpdateProfile={handleUpdateProfile}
                />
              }
            />
            <Route
              path="/u/:walletAddress"
              element={
                <Profile
                  walletConnected={walletConnected}
                  walletAddress={walletAddress}
                  handleConnect={handleConnect}
                  onUpdateProfile={handleUpdateProfile}
                />
              }
            />
            <Route path="/verify-check" element={<VerifyCheck />} />
            <Route path="/verify" element={<VerifyCheck />} />
            <Route path="/explorer" element={<VerifyCheck />} />
            <Route
              path="/gate"
              element={
                <GateDemo
                  walletConnected={walletConnected}
                  walletAddress={walletAddress}
                  handleConnect={handleConnect}
                />
              }
            />
            <Route
              path="/playground"
              element={
                <GateDemo
                  walletConnected={walletConnected}
                  walletAddress={walletAddress}
                  handleConnect={handleConnect}
                />
              }
            />
            <Route path="/privacy" element={<Legal type="privacy" />} />
            <Route path="/terms" element={<Legal type="terms" />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>

        <Footer />
      </div>
    </Router>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <SolanaProviders>
        <AppShell />
      </SolanaProviders>
    </ErrorBoundary>
  );
}

export default App;
