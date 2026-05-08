import React from 'react';
import { motion } from 'framer-motion';
import { Book, Code, Terminal, FileText, ChevronRight } from 'lucide-react';

const Docs = () => {
  return (
    <div className="page-content" style={{ display: 'flex', minHeight: '100vh', paddingTop: '100px' }}>
      {/* Sidebar */}
      <aside className="docs-sidebar">
        <div className="docs-nav-group">
          <h4>GETTING STARTED</h4>
          <a href="#" className="active">Introduction</a>
          <a href="#">Quick Start</a>
          <a href="#">Security Model</a>
        </div>
        <div className="docs-nav-group">
          <h4>INTEGRATION</h4>
          <a href="#">React SDK</a>
          <a href="#">Node.js API</a>
          <a href="#">Smart Contracts</a>
        </div>
        <div className="docs-nav-group">
          <h4>PROTOCOLS</h4>
          <a href="#">ZK-Proofs</a>
          <a href="#">Governance</a>
        </div>
      </aside>

      {/* Main Content */}
      <main className="docs-main">
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 style={{ fontSize: '3.5rem', marginBottom: '24px' }}>Documentation</h1>
          <p className="hero-description" style={{ textAlign: 'left', margin: '0 0 48px' }}>
            Learn how to integrate Verify-ID into your application or protocol.
          </p>

          <div className="neobrutal-card" style={{ marginBottom: '48px' }}>
            <h3 style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Terminal size={24} color="var(--primary-teal)" /> Installation
            </h3>
            <pre className="code-block">
              npm install @verify-id/sdk-react
            </pre>
          </div>

          <div className="neobrutal-card">
            <h3 style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Code size={24} color="var(--primary-purple)" /> Quick Usage
            </h3>
            <pre className="code-block">
{`import { VerifyProvider, useVerify } from '@verify-id/sdk-react';

const MyApp = () => {
  const { verify } = useVerify();
  
  return (
    <button onClick={() => verify('age > 18')}>
      Verify Age
    </button>
  );
};`}
            </pre>
          </div>
        </motion.div>
      </main>
    </div>
  );
};

export default Docs;
