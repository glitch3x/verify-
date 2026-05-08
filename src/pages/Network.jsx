import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Globe, Database, Cpu, Server, Radio } from 'lucide-react';

const Network = () => {
  return (
    <div className="page-content">
      <section className="hero" style={{ paddingTop: '150px' }}>
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="hero-title"
        >
          Verify-ID Network
        </motion.h1>
        <p className="hero-description">
          A global decentralized network of verifiers ensuring the integrity of the Solana identity layer.
        </p>
      </section>

      <section className="stats-section" style={{ maxWidth: '1200px', margin: '0 auto 100px', padding: '0 24px' }}>
        <div className="features-grid">
          <div className="neobrutal-card" style={{ background: 'var(--primary-teal)', textAlign: 'center' }}>
            <h2 style={{ fontSize: '4rem' }}>2.4M</h2>
            <p style={{ fontWeight: 700 }}>VERIFIED IDENTITIES</p>
          </div>
          <div className="neobrutal-card" style={{ background: 'var(--primary-purple)', color: '#fff', textAlign: 'center' }}>
            <h2 style={{ fontSize: '4rem' }}>450+</h2>
            <p style={{ fontWeight: 700 }}>ACTIVE NODES</p>
          </div>
          <div className="neobrutal-card" style={{ background: '#fff', textAlign: 'center' }}>
            <h2 style={{ fontSize: '4rem' }}>0.02s</h2>
            <p style={{ fontWeight: 700 }}>AVG. VERIFICATION TIME</p>
          </div>
        </div>
      </section>

      <section className="network-map" style={{ maxWidth: '1200px', margin: '0 auto 150px', padding: '0 24px' }}>
        <div className="neobrutal-card" style={{ minHeight: '400px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#000', color: 'var(--primary-teal)' }}>
          <Radio size={80} className="pulse-animation" />
          <h3 style={{ marginTop: '32px', fontSize: '2rem' }}>Global Node Connectivity: ACTIVE</h3>
          <p style={{ color: 'rgba(41, 182, 175, 0.7)', marginTop: '16px' }}>Network Status: HEALTHY | 99.99% Uptime</p>
        </div>
      </section>
    </div>
  );
};

export default Network;
