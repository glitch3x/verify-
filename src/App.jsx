import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Mail, Link as LinkIcon, Shield } from 'lucide-react';
import './App.css';

// Pages
import Home from './pages/Home';
import Features from './pages/Features';
import Network from './pages/Network';
import Docs from './pages/Docs';

const Navbar = ({ walletConnected, handleConnect }) => {
  const location = useLocation();
  
  return (
    <motion.nav 
      initial={{ y: -100, x: "-50%" }}
      animate={{ y: 0, x: "-50%" }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="navbar"
    >
      <Link to="/" className="logo-container" style={{ textDecoration: 'none' }}>
        <div className="logo-scanner">
          <Shield size={24} color="var(--primary-teal)" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }} />
        </div>
        <span className="logo">Verify-ID</span>
      </Link>
      <div className="nav-links">
        <Link to="/features" className={`nav-link ${location.pathname === '/features' ? 'active' : ''}`}>Features</Link>
        <Link to="/network" className={`nav-link ${location.pathname === '/network' ? 'active' : ''}`}>Network</Link>
        <Link to="/docs" className={`nav-link ${location.pathname === '/docs' ? 'active' : ''}`}>Docs</Link>
      </div>
      <div className="nav-actions">
        <button className="neobrutal-btn" onClick={handleConnect}>
          {walletConnected ? '0x71C...4f9' : 'Connect Wallet'}
        </button>
      </div>
    </motion.nav>
  );
};

const Footer = () => (
  <footer className="rich-footer">
    <div className="footer-grid">
      <div className="footer-brand">
        <Link to="/" className="logo" style={{ color: '#fff', fontSize: '2.5rem', marginBottom: '16px' }}>Verify-ID</Link>
        <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '32px', fontSize: '1.1rem' }}>
          Secure, private, and decentralized identity verification infrastructure. Verify once, trusted everywhere across the entire ecosystem.
        </p>
        <button className="neobrutal-btn primary" style={{ marginBottom: '40px' }}>Get Started</button>
        <div className="social-links">
          <button className="social-icon"><Globe size={20} /></button>
          <button className="social-icon"><LinkIcon size={20} /></button>
          <button className="social-icon"><Mail size={20} /></button>
        </div>
      </div>

      <div className="footer-links">
        <h4 style={{ color: '#fff', marginBottom: '24px' }}>Quick Links</h4>
        <div className="link-column">
          <Link to="/network">How it Works</Link>
          <Link to="/features">Features</Link>
          <a href="#">FAQs</a>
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
          <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--primary-teal)' }}></div>
          <span>Built on Solana</span>
        </div>
      </div>
    </div>
    <div className="footer-bottom">
      <p>© 2026 Verify-ID. All rights reserved.</p>
      <div style={{ display: 'flex', gap: '24px' }}>
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
      </div>
    </div>
  </footer>
);

function App() {
  const [walletConnected, setWalletConnected] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [step, setStep] = useState(1);

  const handleConnect = () => setWalletConnected(true);

  const startVerification = () => {
    setVerifying(true);
    setTimeout(() => {
      setStep(2);
      setTimeout(() => {
        setStep(3);
        setTimeout(() => {
          setStep(4);
          setVerifying(false);
        }, 2000);
      }, 2000);
    }, 1500);
  };

  return (
    <Router>
      <div className="app-container">
        <Navbar walletConnected={walletConnected} handleConnect={handleConnect} />
        
        <Routes>
          <Route path="/" element={
            <Home 
              walletConnected={walletConnected} 
              handleConnect={handleConnect}
              verifying={verifying}
              setVerifying={setVerifying}
              step={step}
              setStep={setStep}
              startVerification={startVerification}
            />
          } />
          <Route path="/features" element={<Features />} />
          <Route path="/network" element={<Network />} />
          <Route path="/docs" element={<Docs />} />
        </Routes>

        <Footer />
      </div>
    </Router>
  );
}

export default App;
