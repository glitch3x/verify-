import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Radio, CheckCircle } from 'lucide-react';
import { fetchNetworkStats } from '../api/verifyApi';

const EMPTY_STATS = {
  storageEngine: 'offline',
  cacheEngine: 'offline',
  totalIssued: 0,
  activeCredentials: 0,
  revokedCredentials: 0,
  ed25519SignedCount: 0,
  onChainConfirmedCount: 0,
  indexedTransactionsCount: 0,
  lastIndexedSlot: null,
  uptimeSeconds: 0,
  recentVerifications: [],
};

const Network = () => {
  const [stats, setStats] = useState(EMPTY_STATS);
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    let active = true;
    fetchNetworkStats()
      .then((data) => {
        if (!active) return;
        setStats({ ...EMPTY_STATS, ...(data || {}) });
        setLiveConnected(true);
      })
      .catch(() => {
        if (!active) return;
        setLiveConnected(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page-content">
      <section className="hero" style={{ paddingTop: '150px', textAlign: 'center', paddingLeft: '24px', paddingRight: '24px' }}>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="hero-title"
          style={{ margin: '0 auto 24px' }}
        >
          Verify-ID Network
        </motion.h1>
        <p className="hero-description" style={{ margin: '0 auto 48px' }}>
          Live telemetry from the Verify-ID attestation registry and Solana Devnet indexer.
        </p>
      </section>

      <section className="stats-section" style={{ maxWidth: '1200px', margin: '0 auto 100px', padding: '0 24px' }}>
        <div className="features-grid">
          <div className="neobrutal-card" style={{ background: 'var(--primary-teal)', textAlign: 'center' }}>
            <h2 style={{ fontSize: '4rem' }}>{stats.activeCredentials}</h2>
            <p style={{ fontWeight: 700 }}>ACTIVE CREDENTIALS</p>
          </div>
          <div className="neobrutal-card" style={{ background: 'var(--primary-purple)', color: '#fff', textAlign: 'center' }}>
            <h2 style={{ fontSize: '4rem', color: '#fff' }}>{stats.ed25519SignedCount}</h2>
            <p style={{ fontWeight: 700 }}>WALLET-SIGNED PROOFS</p>
          </div>
          <div className="neobrutal-card" style={{ background: '#fff', textAlign: 'center' }}>
            <h2 style={{ fontSize: '4rem' }}>{stats.onChainConfirmedCount}</h2>
            <p style={{ fontWeight: 700 }}>ON-CHAIN CONFIRMED ({stats.totalIssued} TOTAL)</p>
          </div>
        </div>
      </section>

      <section className="network-map" style={{ maxWidth: '1200px', margin: '0 auto 150px', padding: '0 24px' }}>
        <div className="neobrutal-card" style={{ minHeight: '400px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#000', color: 'var(--primary-teal)', textAlign: 'center' }}>
          <Radio size={80} className="pulse-animation" />
          <h3 style={{ marginTop: '32px', fontSize: '2rem', color: 'var(--primary-teal)' }}>
            Registry Status: {liveConnected ? 'LIVE' : 'BACKEND OFFLINE'}
          </h3>
          <p style={{ color: 'rgba(41, 182, 175, 0.7)', marginTop: '16px' }}>
            {liveConnected
              ? `DB: ${stats.storageEngine} | Cache: ${stats.cacheEngine} | Indexed Txs: ${stats.indexedTransactionsCount}${stats.lastIndexedSlot ? ` (Slot #${stats.lastIndexedSlot})` : ''} | Uptime: ${stats.uptimeSeconds}s`
              : 'Start backend server (npm run dev:server) to view live registry metrics'}
          </p>

          {Array.isArray(stats.recentVerifications) && stats.recentVerifications.length > 0 && (
            <div style={{ marginTop: '32px', width: '100%', maxWidth: '680px', textAlign: 'left' }}>
              <p style={{ color: '#fff', fontWeight: 700, marginBottom: '12px' }}>Recent Credentials</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {stats.recentVerifications.map((item) => (
                  <div
                    key={item.did}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      flexWrap: 'wrap',
                      padding: '10px 14px',
                      border: '1px solid rgba(41, 182, 175, 0.4)',
                      borderRadius: '10px',
                      fontSize: '0.9rem',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <CheckCircle size={16} /> {item.walletPreview} • {item.claimSummary}
                    </span>
                    <span style={{ color: 'rgba(255,255,255,0.65)' }}>
                      {item.status} ({item.mode}{item.onChainConfirmed ? ' • on-chain' : ''})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Network;
