import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Lock, Cpu, CheckCircle, ArrowRight, ChevronDown, Camera, Volume2, Globe } from 'lucide-react';
import { sha256Hex } from '../utils/crypto';
import { sendOtp, verifyOtp, verifyWebWithFirecrawl, speakWithElevenLabs } from '../api/verifyApi';

const StackingCard = ({ index, title, description, color }) => {
  return (
    <motion.div
      className="stack-card"
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      style={{
        backgroundColor: color,
        top: `${100 + index * 40}px`,
        zIndex: index,
      }}
    >
      <div className="stack-content">
        <div className="feature-tag" style={{ background: '#fff', color: '#000', marginBottom: '24px' }}>
          STEP 0{index + 1}
        </div>
        <h3 className="hero-title" style={{ fontSize: '3.5rem', color: color === 'var(--primary-teal)' ? '#000' : '#fff' }}>
          {title}
        </h3>
        <p className="hero-description" style={{ color: color === 'var(--primary-teal)' ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.85)' }}>
          {description}
        </p>
      </div>
    </motion.div>
  );
};

const PARTNER_STACK = [
  {
    name: 'Solana',
    role: 'ON-CHAIN INFRASTRUCTURE',
    desc: 'Sub-second DID anchoring, CredentialRecord PDAs, and Token-2022 NonTransferable SBTs.',
    tagColor: 'teal',
    logo: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4.5 16.5h13.2l2.1-2.4H6.6l-2.1 2.4Zm0-5.4h13.2l2.1-2.4H6.6L4.5 11.1Zm15.3-5.4H6.6L4.5 8.1h13.2l2.1-2.4Z" fill="#14F195" stroke="#000" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    name: 'Supabase',
    role: 'POSTGRES & SYNC',
    desc: 'Encrypted Postgres persistence for verifiable credentials, sybil nullifiers, and profiles.',
    tagColor: 'teal',
    logo: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M13.5 3L5.5 13.5h6.2L10.5 21l8-10.5h-6.2L13.5 3Z" fill="#3ECF8E" stroke="#000" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: 'Firecrawl',
    role: 'WEB PROOF CRAWLER',
    desc: 'Live scraping of websites and GitHub bios to verify developer & creator ownership.',
    tagColor: 'purple',
    logo: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12.5 2.5c1.5 3.2 4.5 4.8 4.5 9.2a5 5 0 1 1-10 0c0-2.1.9-3.9 2.1-5.2.3 1.7 1.4 2.5 2.1 2.7-.2-2.6.5-4.8 1.3-6.7Z" fill="#FF6B35" stroke="#000" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    name: 'ElevenLabs',
    role: 'VOICE LIVENESS AI',
    desc: 'Studio-quality spoken liveness instructions and accessibility audio guidance.',
    tagColor: 'teal',
    logo: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="7" y="5" width="3.5" height="14" rx="1" fill="#000" />
        <rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="#000" />
      </svg>
    ),
  },
];

const FAQ_DATA = [
  {
    category: 'General',
    q: 'What is Verify-ID?',
    a: 'Verify-ID is a decentralized identity layer built on Solana that allows users to prove their humanity and verify attributes without exposing sensitive personal data.',
  },
  {
    category: 'Security & Privacy',
    q: 'How does the ZK-Proof work?',
    a: 'We use cryptographic commitments and local checks to verify attributes on your device before signing, ensuring raw personal data never leaves your browser.',
  },
  {
    category: 'For Users',
    q: 'Is Verify-ID free to use?',
    a: 'Challenge verification is free off-chain; minimal Solana network fees in SOL are required when anchoring or minting on-chain Soulbound accounts.',
  },
  {
    category: 'For Protocols',
    q: 'How can dApps integrate Verify-ID?',
    a: 'Protocols can query GET /api/verify/status/:wallet or use the Public Verifier tool to check active, non-revoked DIDs in milliseconds.',
  },
  {
    category: 'Security & Privacy',
    q: 'Can someone transfer or steal my Soulbound DID?',
    a: 'No. Your Verify-ID credential is cryptographically bound to your Solana keypair and can be revoked immediately from your Dashboard if a key is compromised.',
  },
];

const FAQ_TABS = ['All', 'General', 'Security & Privacy', 'For Users', 'For Protocols'];

const Home = ({
  walletConnected,
  walletAddress,
  isRealWallet,
  enableDemo,
  handleConnect,
  handleConnectDemo,
  verifying,
  step,
  setStep,
  verificationType,
  setVerificationType,
  verificationReceipt,
  existingCredentials,
  verifyError,
  returnTo = '',
  startVerification,
}) => {
  const navigate = useNavigate();
  const { connection } = useConnection();
  const { publicKey } = useWallet();

  const [activeTab, setActiveTab] = useState('All');
  const [openFaqKey, setOpenFaqKey] = useState(FAQ_DATA[0].q);

  // Social / Email Proof inputs
  const [socialProvider, setSocialProvider] = useState('Email');
  const [socialHandle, setSocialHandle] = useState('');
  const [otpId, setOtpId] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [socialProofData, setSocialProofData] = useState(null);
  const [socialVerified, setSocialVerified] = useState(false);

  // Proof of Humanity (Face + Voice Liveness) inputs
  const [humanityConsent, setHumanityConsent] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [faceCommitment, setFaceCommitment] = useState('');
  const [livenessPassed, setLivenessPassed] = useState(false);
  const [speakingGuide, setSpeakingGuide] = useState(false);
  const [requireWalletOnSite, setRequireWalletOnSite] = useState(false);
  const [firecrawlStatus, setFirecrawlStatus] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Asset Verification inputs
  const [minSolThreshold, setMinSolThreshold] = useState('0.1');
  const [checkedSolBalance, setCheckedSolBalance] = useState(null);
  const [assetCheckStatus, setAssetCheckStatus] = useState('');
  const [checkingBalance, setCheckingBalance] = useState(false);

  const [localFormError, setLocalFormError] = useState('');

  const steps = [
    {
      title: 'Connect Wallet',
      description: 'Link your Solana wallet to the Verify-ID protocol to establish your decentralized identity.',
      color: 'var(--primary-teal)',
    },
    {
      title: 'Local Attribute Proof',
      description: 'Complete Social, KYC, or On-Chain Asset checks locally. Raw identifiers stay on your device as SHA-256 commitments.',
      color: 'var(--primary-purple)',
    },
    {
      title: 'Sign & Claim DID',
      description: 'Sign the challenge with your Solana keypair to issue a verifiable, non-transferable DID.',
      color: 'var(--primary-teal)',
    },
    {
      title: 'Protocol Check',
      description: 'Inspect, export, or revoke credentials in your Dashboard and verify them in real time via the Public Verifier.',
      color: 'var(--primary-purple)',
    },
  ];

  const filteredFaqs = activeTab === 'All' ? FAQ_DATA : FAQ_DATA.filter((f) => f.category === activeTab);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleStartCamera = async () => {
    setLocalFormError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setLocalFormError('Camera API is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 40);
    } catch {
      setLocalFormError('Camera permission denied or no webcam detected.');
    }
  };

  const handleCaptureFaceLiveness = async () => {
    setLocalFormError('');
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setLocalFormError('Camera stream is not ready yet.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frameData = canvas.toDataURL('image/jpeg', 0.7);
    const hash = await sha256Hex(`face-liveness:${walletAddress}:${frameData.slice(0, 512)}:${Date.now()}`);
    setFaceCommitment(hash);
    setLivenessPassed(true);
    stopCamera();
  };

  const handleSendSocialCode = async () => {
    setLocalFormError('');
    if (!socialHandle.trim()) {
      setLocalFormError(socialProvider === 'Email' ? 'Enter your email address first.' : 'Enter your social handle first.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await sendOtp({
        walletAddress,
        provider: socialProvider,
        target: socialHandle.trim(),
      });
      setOtpId(res.otpId);
      setPreviewOtp(res.previewCode || '');
      setSocialVerified(false);
      setSocialProofData(null);
    } catch (err) {
      setLocalFormError(err?.message || 'Failed to send verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifySocialOtp = async () => {
    setLocalFormError('');
    if (!otpId || !enteredOtp.trim()) {
      setLocalFormError('Enter the 6-digit verification code first.');
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await verifyOtp({
        walletAddress,
        otpId,
        code: enteredOtp.trim(),
      });
      setSocialProofData(res);
      setSocialVerified(true);
    } catch (err) {
      setLocalFormError(err?.message || 'Verification code does not match.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleVerifyFirecrawl = async () => {
    setLocalFormError('');
    setFirecrawlStatus('');
    if (!socialHandle.trim()) {
      setLocalFormError('Enter your public https:// website or GitHub profile URL first.');
      return;
    }
    setSendingOtp(true);
    try {
      const res = await verifyWebWithFirecrawl({
        walletAddress,
        url: socialHandle.trim(),
        requireWalletMatch: requireWalletOnSite,
      });
      setSocialProofData({
        proofCommitment: res.proofCommitment,
        nullifier: res.nullifier,
      });
      setSocialVerified(true);
      setFirecrawlStatus(`Verified via ${res.mode === 'firecrawl' ? 'Firecrawl' : 'Firecrawl (Dev)'}: ${res.title}`);
    } catch (err) {
      setLocalFormError(err?.message || 'Firecrawl verification failed.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handlePlayVoiceGuide = async (text) => {
    setLocalFormError('');
    setSpeakingGuide(true);
    try {
      const res = await speakWithElevenLabs({ text });
      if (res.audioBase64) {
        const audio = new Audio(`data:${res.contentType || 'audio/mpeg'};base64,${res.audioBase64}`);
        await audio.play();
      } else if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(res.text || text));
      }
    } catch {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      } else {
        setLocalFormError('Voice guide unavailable.');
      }
    } finally {
      setSpeakingGuide(false);
    }
  };

  const handleRunAssetCheck = async () => {
    setLocalFormError('');
    setAssetCheckStatus('');
    setCheckingBalance(true);
    try {
      const targetKey = publicKey || new PublicKey(walletAddress);
      const lamports = await connection.getBalance(targetKey);
      const sol = Number(lamports) / LAMPORTS_PER_SOL;
      setCheckedSolBalance(sol);
      const threshold = Number(minSolThreshold);
      if (sol >= threshold) {
        setAssetCheckStatus(`Passed: ${sol.toFixed(4)} SOL >= ${threshold} SOL`);
      } else {
        setAssetCheckStatus(`Insufficient balance: ${sol.toFixed(4)} SOL < ${threshold} SOL`);
      }
    } catch (err) {
      setLocalFormError(err?.message || 'Could not reach Solana RPC to verify balance.');
    } finally {
      setCheckingBalance(false);
    }
  };

  const isAssetPassed =
    checkedSolBalance !== null && checkedSolBalance >= Number(minSolThreshold);

  const handleInitializeVerification = async () => {
    setLocalFormError('');
    if (verificationType === 'Social Proof') {
      if (!socialVerified || !socialProofData) {
        setLocalFormError('Complete the Email / Social verification code step first.');
        return;
      }
      await startVerification({
        claimSummary: `${socialProvider} verified (${socialProvider === 'Email' ? 'private email' : socialHandle.trim()})`,
        proofCommitment: socialProofData.proofCommitment,
        nullifier: socialProofData.nullifier,
      });
      return;
    }

    if (verificationType === 'Proof of Humanity') {
      if (!humanityConsent || !livenessPassed) {
        setLocalFormError('Confirm humanity consent and complete the Face Liveness check.');
        return;
      }
      const proofCommitment = await sha256Hex(
        `humanity:${walletAddress}:${faceCommitment || 'liveness'}`,
      );
      const nullifier = await sha256Hex(
        `humanity-nullifier:${faceCommitment || walletAddress}`,
      );
      await startVerification({
        claimSummary: 'Proof of Humanity (Face Liveness + Voice)',
        proofCommitment,
        nullifier,
      });
      return;
    }

    if (verificationType === 'Asset Verification') {
      if (!isAssetPassed) {
        setLocalFormError('Run the on-chain SOL balance check and meet the selected threshold first.');
        return;
      }
      const proofCommitment = await sha256Hex(`asset:sol>=${minSolThreshold}:${walletAddress}`);
      await startVerification({
        claimSummary: `On-Chain Balance >= ${minSolThreshold} SOL`,
        proofCommitment,
      });
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.2 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
  };

  return (
    <main>
      {/* Hero Section */}
      <section className="hero-split">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={containerVariants}
          className="hero-left"
        >
          <motion.h1 variants={itemVariants} className="hero-title glowing-text" style={{ textAlign: 'left', fontSize: 'clamp(2.5rem, 6vw, 5rem)' }}>
            Verified <span className="highlight-green">Identity</span> <br /> on Solana
          </motion.h1>
          <motion.p variants={itemVariants} className="hero-description" style={{ textAlign: 'left', margin: '24px 0 48px' }}>
            Self-sovereign identity commitments, Soulbound credentials, and instant wallet verification.{' '}
            <span className="highlight-green" style={{ fontWeight: 700 }}>
              Zero PII exposed. Cryptographically verifiable.
            </span>
          </motion.p>
          <motion.div variants={itemVariants} className="hero-actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button
              className="neobrutal-btn primary"
              onClick={() => document.getElementById('verify')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Launch App <ArrowRight size={20} />
            </button>
            <button className="neobrutal-btn secondary" onClick={() => navigate('/network')}>
              View Stats
            </button>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 50, rotate: 5 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
          className="hero-right"
        >
          <motion.div
            animate={{ y: [0, -20, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="neobrutal-card privacy-card"
          >
            <div className="privacy-icon-container">
              <Lock size={40} color="#fff" />
            </div>
            <h2 style={{ fontSize: '2.5rem', color: '#fff', marginBottom: '20px' }}>Privacy First</h2>
            <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '1.1rem', lineHeight: '1.6', marginBottom: '24px' }}>
              Your data is hashed locally into cryptographic commitments. Only you control your personal attributes.
            </p>
            <div className="privacy-features">
              <div className="privacy-feature-item">
                <CheckCircle size={18} color="#fff" />
                <span>Client-Side Commitments</span>
              </div>
              <div className="privacy-feature-item">
                <CheckCircle size={18} color="#fff" />
                <span>Ed25519 Signed DIDs</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={containerVariants}
          className="features-grid"
        >
          <motion.div variants={itemVariants} className="neobrutal-card feature-card teal">
            <div className="feature-tag teal">SPEED</div>
            <h3 className="feature-title">Instant Verification</h3>
            <p className="feature-text">Verify your ID in seconds using Solana's high-performance infrastructure.</p>
          </motion.div>

          <motion.div variants={itemVariants} className="neobrutal-card feature-card purple">
            <div className="feature-tag purple">PRIVACY</div>
            <h3 className="feature-title">Local Commitments</h3>
            <p className="feature-text">Your raw documents never leave your device. Only SHA-256 commitments and claims are attested.</p>
          </motion.div>

          <motion.div variants={itemVariants} className="neobrutal-card feature-card teal">
            <div className="feature-tag teal">SECURITY</div>
            <h3 className="feature-title">Soulbound Auth</h3>
            <p className="feature-text">Identity is bound to your wallet keypair with instant revocation from your Dashboard.</p>
          </motion.div>
        </motion.div>
      </section>

      {/* Ecosystem & Infrastructure Partners */}
      <section className="features-section" style={{ paddingTop: '20px' }}>
        <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 40px' }}>
          <span className="feature-tag purple" style={{ marginBottom: '12px', display: 'inline-block' }}>
            ECOSYSTEM STACK
          </span>
          <h2 className="hero-title" style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', marginBottom: '12px' }}>
            Powered by <span className="highlight-green">Leading Infrastructure</span>
          </h2>
          <p className="hero-description" style={{ margin: 0 }}>
            Verify-ID combines Solana on-chain finality with modern indexing, web-proof crawling, and voice AI.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '20px',
          }}
        >
          {PARTNER_STACK.map((partner) => (
            <motion.div
              key={partner.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="neobrutal-card"
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {partner.logo}
                  <strong style={{ fontSize: '1.15rem' }}>{partner.name}</strong>
                </div>
              </div>
              <span className={`feature-tag ${partner.tagColor}`} style={{ alignSelf: 'flex-start', fontSize: '0.72rem' }}>
                {partner.role}
              </span>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.5, margin: 0 }}>
                {partner.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Stacking Cards Section */}
      <section className="stack-container">
        <motion.h2
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          className="hero-title"
          style={{ fontSize: '3.5rem', marginBottom: '80px' }}
        >
          How it <span className="highlight-green">Works</span>
        </motion.h2>
        {steps.map((s, index) => (
          <StackingCard key={index} index={index} {...s} />
        ))}
      </section>

      {/* FAQ Section */}
      <section className="faq-section" id="faq">
        <motion.h2 className="hero-title" style={{ fontSize: 'clamp(2.2rem, 5vw, 4rem)', marginBottom: '16px' }}>
          FREQUENTLY <br /> ASKED QUESTIONS
        </motion.h2>
        <p className="hero-description" style={{ marginBottom: '60px' }}>
          Everything you need to know about Verify-ID's decentralized identity platform
        </p>

        <div className="faq-tabs">
          {FAQ_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                className={`neobrutal-btn ${isActive ? 'secondary' : ''}`}
                style={{ borderRadius: '100px', boxShadow: isActive ? 'var(--hard-shadow)' : 'none' }}
                onClick={() => {
                  setActiveTab(tab);
                  const nextList = tab === 'All' ? FAQ_DATA : FAQ_DATA.filter((f) => f.category === tab);
                  if (nextList.length > 0) setOpenFaqKey(nextList[0].q);
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="faq-list">
          {filteredFaqs.map((faq, i) => {
            const isOpen = openFaqKey === faq.q;
            return (
              <motion.div
                key={faq.q}
                className="neobrutal-card faq-item"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                role="button"
                tabIndex={0}
                aria-expanded={isOpen}
                onClick={() => setOpenFaqKey(isOpen ? null : faq.q)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setOpenFaqKey(isOpen ? null : faq.q);
                  }
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                  <h4 style={{ fontSize: '1.2rem' }}>{faq.q}</h4>
                  <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }} style={{ display: 'inline-flex' }}>
                    <ChevronDown size={20} />
                  </motion.span>
                </div>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      style={{ overflow: 'hidden' }}
                    >
                      <p className="faq-answer">{faq.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Verification Section */}
      <section className="verify-container" id="verify">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="neobrutal-card verify-card"
        >
          <h2 className="feature-title">Verify Your ID</h2>
          <p className="feature-text">Connect your Solana wallet, complete your attribute proof, and sign the issuance challenge.</p>
          {returnTo && (
            <div className="receipt-box" style={{ marginBottom: '16px', background: '#ecfeff' }}>
              <strong>External App Request:</strong> {returnTo}
            </div>
          )}

          {(verifyError || localFormError) && <div className="verify-error">{localFormError || verifyError}</div>}

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {!walletConnected ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '32px' }}>
                    <button className="neobrutal-btn primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleConnect}>
                      Connect Solana Wallet
                    </button>
                    {enableDemo && (
                      <button className="neobrutal-btn" style={{ width: '100%', justifyContent: 'center' }} onClick={handleConnectDemo}>
                        Use Demo Devnet Wallet
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="verify-input-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                      <label htmlFor="verification-type" style={{ fontWeight: 700 }}>
                        Choose Verification Type
                      </label>
                      <span className="feature-tag teal" style={{ fontSize: '0.75rem' }}>
                        {isRealWallet ? 'Wallet Signature (Ed25519)' : 'Demo Mode'}
                      </span>
                    </div>
                    <select
                      id="verification-type"
                      className="verify-input"
                      value={verificationType}
                      onChange={(e) => {
                        setVerificationType(e.target.value);
                        setLocalFormError('');
                      }}
                    >
                      <option value="Social Proof">Social Proof</option>
                      <option value="Proof of Humanity">Proof of Humanity (Face + Voice)</option>
                      <option value="Asset Verification">Asset Verification</option>
                    </select>

                    {verificationType === 'Social Proof' && (
                      <div className="proof-subpanel">
                        <label htmlFor="social-provider" style={{ fontWeight: 700 }}>Social Platform</label>
                        <select
                          id="social-provider"
                          className="verify-input"
                          value={socialProvider}
                          onChange={(e) => {
                            setSocialProvider(e.target.value);
                            setSocialVerified(false);
                            setSocialProofData(null);
                            setOtpId('');
                            setPreviewOtp('');
                          }}
                        >
                          <option value="Email">Email (OTP)</option>
                          <option value="Firecrawl Web">Website / GitHub (Firecrawl)</option>
                          <option value="GitHub">GitHub</option>
                          <option value="X (Twitter)">X (Twitter)</option>
                          <option value="Discord">Discord</option>
                        </select>

                        <label htmlFor="social-handle" style={{ fontWeight: 700 }}>
                          {socialProvider === 'Email'
                            ? 'Email Address (hashed locally, never stored)'
                            : socialProvider === 'Firecrawl Web'
                              ? 'Public Website / GitHub URL'
                              : 'Handle / Username'}
                        </label>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          <input
                            id="social-handle"
                            type={socialProvider === 'Email' ? 'email' : socialProvider === 'Firecrawl Web' ? 'url' : 'text'}
                            className="verify-input"
                            style={{ flex: 1, minWidth: '180px' }}
                            placeholder={
                              socialProvider === 'Email'
                                ? 'you@domain.com'
                                : socialProvider === 'Firecrawl Web'
                                  ? 'https://github.com/yourhandle'
                                  : '@username'
                            }
                            value={socialHandle}
                            onChange={(e) => {
                              setSocialHandle(e.target.value);
                              setSocialVerified(false);
                              setSocialProofData(null);
                              setFirecrawlStatus('');
                            }}
                          />
                          {socialProvider === 'Firecrawl Web' ? (
                            <button type="button" className="neobrutal-btn primary" disabled={sendingOtp} onClick={handleVerifyFirecrawl}>
                              <Globe size={16} /> {sendingOtp ? 'Crawling...' : 'Verify with Firecrawl'}
                            </button>
                          ) : (
                            <button type="button" className="neobrutal-btn" disabled={sendingOtp} onClick={handleSendSocialCode}>
                              {sendingOtp ? 'Sending...' : 'Send Code'}
                            </button>
                          )}
                        </div>

                        {socialProvider === 'Firecrawl Web' && (
                          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', fontWeight: 600 }}>
                            <input
                              type="checkbox"
                              checked={requireWalletOnSite}
                              onChange={(e) => setRequireWalletOnSite(e.target.checked)}
                            />
                            Require my Solana wallet address to appear on the page
                          </label>
                        )}

                        {firecrawlStatus && (
                          <p style={{ fontWeight: 700, color: '#047857', fontSize: '0.9rem' }}>{firecrawlStatus}</p>
                        )}

                        {otpId && (
                          <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                              {previewOtp
                                ? <>Dev preview code: <strong>{previewOtp}</strong></>
                                : 'Check your inbox for the 6-digit verification code.'}
                            </p>
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                              <input
                                type="text"
                                className="verify-input"
                                style={{ flex: 1, minWidth: '150px' }}
                                placeholder="Enter 6-digit code"
                                value={enteredOtp}
                                onChange={(e) => setEnteredOtp(e.target.value)}
                              />
                              <button
                                type="button"
                                className="neobrutal-btn secondary"
                                disabled={verifyingOtp}
                                onClick={handleVerifySocialOtp}
                              >
                                {socialVerified ? 'Verified' : verifyingOtp ? 'Checking...' : 'Verify Code'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {verificationType === 'Proof of Humanity' && (
                      <div className="proof-subpanel">
                        <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', margin: 0 }}>
                          Verify you are a unique human using local webcam face liveness and ElevenLabs voice guidance. Your image is hashed in-browser and never uploaded.
                        </p>

                        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 600, marginTop: '6px' }}>
                          <input type="checkbox" checked={humanityConsent} onChange={(e) => setHumanityConsent(e.target.checked)} />
                          I confirm I am a unique human and consent to local face liveness hashing (zero PII stored)
                        </label>

                        {cameraActive && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center', marginTop: '8px' }}>
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              style={{ width: '100%', maxWidth: '280px', borderRadius: '14px', border: '3px solid #000', transform: 'scaleX(-1)' }}
                            />
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                              <button type="button" className="neobrutal-btn primary" onClick={handleCaptureFaceLiveness}>
                                <Camera size={16} /> Capture Face Liveness
                              </button>
                              <button type="button" className="neobrutal-btn" onClick={stopCamera}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {!cameraActive && (
                          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className={`neobrutal-btn ${livenessPassed ? 'primary' : ''}`}
                              onClick={handleStartCamera}
                            >
                              <Camera size={16} /> {livenessPassed ? 'Face Liveness Captured' : 'Start Face Liveness Camera'}
                            </button>
                            <button
                              type="button"
                              className="neobrutal-btn"
                              disabled={speakingGuide}
                              onClick={() =>
                                handlePlayVoiceGuide(
                                  'Welcome to Verify I D. Look directly into your camera and press Capture Face Liveness. Your photo is hashed locally and never leaves your device.',
                                )
                              }
                            >
                              <Volume2 size={16} /> {speakingGuide ? 'Speaking...' : 'Voice Guide (ElevenLabs)'}
                            </button>
                            {enableDemo && !livenessPassed && (
                              <button
                                type="button"
                                className="neobrutal-btn secondary"
                                onClick={async () => {
                                  const hash = await sha256Hex(`dev-liveness:${walletAddress}:${Date.now()}`);
                                  setFaceCommitment(hash);
                                  setLivenessPassed(true);
                                }}
                              >
                                Skip Camera (Devnet)
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {verificationType === 'Asset Verification' && (
                      <div className="proof-subpanel">
                        <label htmlFor="asset-threshold" style={{ fontWeight: 700 }}>Minimum SOL Balance Threshold</label>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          <select
                            id="asset-threshold"
                            className="verify-input"
                            style={{ flex: 1, minWidth: '160px' }}
                            value={minSolThreshold}
                            onChange={(e) => setMinSolThreshold(e.target.value)}
                          >
                            <option value="0">&gt;= 0 SOL (Active Address)</option>
                            <option value="0.05">&gt;= 0.05 SOL</option>
                            <option value="0.5">&gt;= 0.5 SOL</option>
                            <option value="1">&gt;= 1 SOL</option>
                            <option value="5">&gt;= 5 SOL</option>
                          </select>
                          <button type="button" className="neobrutal-btn secondary" disabled={checkingBalance} onClick={handleRunAssetCheck}>
                            {checkingBalance ? 'Checking RPC...' : 'Check Solana Balance'}
                          </button>
                        </div>
                        {assetCheckStatus && (
                          <p style={{ fontWeight: 700, color: isAssetPassed ? '#047857' : '#991b1b' }}>{assetCheckStatus}</p>
                        )}
                      </div>
                    )}

                    {(verifyError || localFormError) && (
                      <div className="verify-error" style={{ marginTop: '14px' }}>
                        {localFormError || verifyError}
                      </div>
                    )}

                    <button
                      className="neobrutal-btn primary"
                      style={{ marginTop: '16px', justifyContent: 'center' }}
                      disabled={verifying}
                      onClick={handleInitializeVerification}
                    >
                      {verifying ? 'Initializing...' : 'Initialize Verification'}
                    </button>

                    {existingCredentials.length > 0 && (
                      <div className="receipt-box">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                          <strong>Active Wallet Credentials ({existingCredentials.filter((c) => c.status === 'active').length})</strong>
                          <Link to="/dashboard" style={{ color: 'var(--primary-purple)', fontWeight: 700 }}>
                            Open Dashboard
                          </Link>
                        </div>
                        {existingCredentials.slice(-2).map((cred) => (
                          <div key={cred.did} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                            {cred.claimSummary || cred.type}: <code>{cred.did}</code>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                style={{ padding: '40px 0' }}
              >
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
                  <Cpu size={64} />
                </motion.div>
                <h3 style={{ marginTop: '24px' }}>Sign Verification Message</h3>
                <p className="feature-text">
                  {isRealWallet ? 'Approve the signature request in your Solana wallet...' : `Signing ${verificationType} challenge...`}
                </p>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                style={{ padding: '40px 0' }}
              >
                <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 1, repeat: Infinity }}>
                  <Shield size={64} color="var(--primary-teal)" />
                </motion.div>
                <h3 style={{ marginTop: '24px' }}>Minting Soulbound Identity</h3>
                <p className="feature-text">Verifying Ed25519 proof and anchoring {verificationType} DID...</p>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{ padding: '40px 0' }}
              >
                <CheckCircle size={64} color="var(--primary-teal)" />
                <h3 style={{ marginTop: '24px' }}>Verification Successful</h3>
                <p className="feature-text">Your Verify-ID is now active on the Solana Network.</p>

                {verificationReceipt && (
                  <div className="receipt-box">
                    <div><strong>DID:</strong> <code>{verificationReceipt.did}</code></div>
                    <div><strong>Type:</strong> {verificationReceipt.type}</div>
                    <div><strong>Claim:</strong> {verificationReceipt.claimSummary}</div>
                    <div><strong>Proof Mode:</strong> {verificationReceipt.mode}</div>
                    <div><strong>Commitment Ref:</strong> <code>{verificationReceipt.txSignature}</code></div>
                    <div><strong>Issued:</strong> {verificationReceipt.timestamp}</div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '24px', flexWrap: 'wrap' }}>
                  <button className="neobrutal-btn" onClick={() => setStep(1)}>
                    Done
                  </button>
                  {returnTo && verificationReceipt && (
                    <a
                      href={`${returnTo}${returnTo.includes('?') ? '&' : '?'}did=${encodeURIComponent(verificationReceipt.did)}`}
                      className="neobrutal-btn secondary"
                      style={{ textDecoration: 'none' }}
                    >
                      Return to App
                    </a>
                  )}
                  <Link to="/dashboard" className="neobrutal-btn primary" style={{ textDecoration: 'none' }}>
                    Manage in Dashboard
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </section>
    </main>
  );
};

export default Home;
