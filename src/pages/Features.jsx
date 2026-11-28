import { motion } from 'framer-motion';
import { Shield, Zap, Lock, Cpu, Globe, Database } from 'lucide-react';

const Features = () => {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <div className="page-content">
      <section className="hero" style={{ paddingTop: '150px', textAlign: 'center', paddingLeft: '24px', paddingRight: '24px' }}>
        <motion.h1
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="hero-title"
          style={{ margin: '0 auto 24px' }}
        >
          Protocol Features
        </motion.h1>
        <p className="hero-description" style={{ margin: '0 auto 48px' }}>
          The Verify-ID protocol is engineered for speed, privacy, and modularity on the Solana blockchain.
        </p>
      </section>

      <section className="features-section" style={{ margin: '0 auto 150px' }}>
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="features-grid"
        >
          {[
            { title: 'ZK-Identity Proofs', desc: 'Prove attributes (age, location, etc.) without revealing your raw data using zero-knowledge proofs.', icon: Lock, color: 'var(--primary-teal)' },
            { title: 'Soulbound Tokens', desc: 'Verify-IDs are non-transferable NFTs tied to your wallet, ensuring one person, one identity.', icon: Shield, color: 'var(--primary-purple)' },
            { title: 'Instant Verification', desc: "Solana's sub-second finality allows for real-time identity checks during any transaction.", icon: Zap, color: 'var(--primary-teal)' },
            { title: 'Cross-Chain Sync', desc: 'While built on Solana, your Verify-ID can be verified on any EVM or Move-based network via our oracle system.', icon: Globe, color: 'var(--primary-purple)' },
            { title: 'Secure Enclaves', desc: "Raw data is processed entirely within your hardware's Trusted Execution Environment (TEE).", icon: Cpu, color: 'var(--primary-teal)' },
            { title: 'Modular SDK', desc: 'Developers can integrate Verify-ID with just 3 lines of code using our plug-and-play SDK.', icon: Database, color: 'var(--primary-purple)' },
          ].map((f, i) => (
            <motion.div key={i} variants={itemVariants} className="neobrutal-card feature-card" style={{ borderColor: f.color }}>
              <f.icon size={48} color={f.color} style={{ marginBottom: '24px' }} />
              <h3 className="feature-title">{f.title}</h3>
              <p className="feature-text">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>
    </div>
  );
};

export default Features;
