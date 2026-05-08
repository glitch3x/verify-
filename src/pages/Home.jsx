import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Zap, Lock, Cpu, Database, CheckCircle, ArrowRight, ChevronDown } from 'lucide-react';

const StackingCard = ({ index, title, description, color }) => {
  return (
    <motion.div 
      className="stack-card"
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      style={{ 
        backgroundColor: color,
        top: `${100 + (index * 40)}px`,
        zIndex: index
      }}
    >
      <div className="stack-content">
        <div className="feature-tag" style={{ background: '#fff', color: '#000', marginBottom: '24px' }}>STEP 0{index + 1}</div>
        <h3 className="hero-title" style={{ fontSize: '3.5rem', color: color === 'var(--primary-teal)' ? '#000' : '#fff' }}>{title}</h3>
        <p className="hero-description" style={{ color: color === 'var(--primary-teal)' ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.8)' }}>{description}</p>
      </div>
    </motion.div>
  );
};

const Home = ({ walletConnected, handleConnect, verifying, setVerifying, step, setStep, startVerification }) => {
  const steps = [
    { title: "Connect Wallet", description: "Link your Solana wallet to the Verify-ID protocol to establish your decentralized node presence.", color: "var(--primary-teal)" },
    { title: "Biometric Proof", description: "Securely capture biometric data locally. Our ZK-proofs ensure your raw data never leaves your secure enclave.", color: "var(--primary-purple)" },
    { title: "Claim DID", description: "User claims a unique, verifiable DID - ready to use across the ecosystem. Your DID is minted as a soul-bound NFT.", color: "var(--primary-teal)" },
    { title: "Protocol Check", description: "Real-time verification of your identity across the network to ensure maximum security and trust.", color: "var(--primary-purple)" },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.2 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } }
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
            The first decentralized identity protocol built for the next 100M users. <span className="highlight-green" style={{ fontWeight: 700 }}>Secure, fast, and fully private.</span>
          </motion.p>
          <motion.div variants={itemVariants} className="hero-actions" style={{ justifyContent: 'flex-start' }}>
            <button className="neobrutal-btn primary" onClick={() => document.getElementById('verify').scrollIntoView({ behavior: 'smooth' })}>
              Launch App <ArrowRight size={20} />
            </button>
            <button className="neobrutal-btn secondary">View Stats</button>
          </motion.div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, x: 50, rotate: 5 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.3 }}
          className="hero-right"
        >
          <motion.div 
            animate={{ y: [0, -20, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="neobrutal-card privacy-card"
          >
            <div className="privacy-icon-container">
              <Lock size={40} color="#fff" />
            </div>
            <h2 style={{ fontSize: '2.5rem', color: '#fff', marginBottom: '20px' }}>Privacy First</h2>
            <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '1.1rem', lineHeight: '1.6', marginBottom: '24px' }}>
              Your data is encrypted and stored securely. End-to-end encryption ensures only you control your personal information.
            </p>
            <div className="privacy-features">
              <div className="privacy-feature-item">
                <CheckCircle size={18} color="var(--primary-teal)" />
                <span>End-to-End Encryption</span>
              </div>
              <div className="privacy-feature-item">
                <CheckCircle size={18} color="var(--primary-teal)" />
                <span>Zero-Knowledge Proofs</span>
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
            <p className="feature-text">Verify your ID in less than 2 seconds using Solana's high-performance infrastructure.</p>
          </motion.div>

          <motion.div variants={itemVariants} className="neobrutal-card feature-card purple">
            <div className="feature-tag purple">PRIVACY</div>
            <h3 className="feature-title">ZK-Identity Proofs</h3>
            <p className="feature-text">Your data never leaves your device. We use Zero-Knowledge proofs to verify attributes without revealing sensitive info.</p>
          </motion.div>

          <motion.div variants={itemVariants} className="neobrutal-card feature-card teal">
            <div className="feature-tag teal">SECURITY</div>
            <h3 className="feature-title">Soulbound Auth</h3>
            <p className="feature-text">Identity is tied permanently to your wallet using soulbound tokens, ensuring non-transferable proof of humanity.</p>
          </motion.div>
        </motion.div>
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
      <section className="faq-section">
        <motion.h2 className="hero-title" style={{ fontSize: '4rem', marginBottom: '16px' }}>
          FREQUENTLY <br /> ASKED QUESTIONS
        </motion.h2>
        <p className="hero-description" style={{ marginBottom: '60px' }}>
          Everything you need to know about Verify-ID's decentralized identity platform
        </p>

        <div className="faq-tabs">
          {['All', 'General', 'Security & Privacy', 'For Users', 'For Protocols'].map((tab, i) => (
            <button key={tab} className={`neobrutal-btn ${i === 0 ? 'secondary' : ''}`} style={{ borderRadius: '100px', boxShadow: i === 0 ? 'var(--hard-shadow)' : 'none' }}>
              {tab}
            </button>
          ))}
        </div>

        <div className="faq-list">
          {[
            { q: "What is Verify-ID?", a: "Verify-ID is a decentralized identity layer built on Solana that allows users to prove their humanity and verify attributes without exposing sensitive personal data." },
            { q: "How does the ZK-Proof work?", a: "We use Zero-Knowledge proofs to generate a cryptographic assurance of your identity. This proof is then verified on-chain, ensuring your raw data never leaves your device." },
            { q: "Is Verify-ID free to use?", a: "While the protocol itself is public, small network fees in SOL are required for minting your Soulbound Identity token on the blockchain." }
          ].map((faq, i) => (
            <motion.div 
              key={i} 
              className="neobrutal-card faq-item"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ fontSize: '1.2rem' }}>{faq.q}</h4>
                <ChevronDown size={20} />
              </div>
            </motion.div>
          ))}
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
          <p className="feature-text">Connect your wallet and start the decentralized verification process.</p>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div 
                key="step1"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {!walletConnected ? (
                  <button className="neobrutal-btn primary" style={{ width: '100%', marginTop: '32px' }} onClick={handleConnect}>
                    Connect Wallet to Start
                  </button>
                ) : (
                  <div className="verify-input-group">
                    <label style={{ fontWeight: 700 }}>Choose Verification Type</label>
                    <select className="verify-input">
                      <option>Social Proof</option>
                      <option>Real Identity (KYC)</option>
                      <option>Asset Verification</option>
                    </select>
                    <button className="neobrutal-btn primary" style={{ marginTop: '20px' }} onClick={startVerification}>
                      Initialize Verification
                    </button>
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
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}>
                  <Cpu size={64} />
                </motion.div>
                <h3 style={{ marginTop: '24px' }}>Sign Verification Message</h3>
                <p className="feature-text">Awaiting signature from your wallet...</p>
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
                <p className="feature-text">Securing your identity on Solana blockchain...</p>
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
                <button className="neobrutal-btn" style={{ marginTop: '24px' }} onClick={() => setStep(1)}>
                  Done
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </section>
    </main>
  );
};

export default Home;
