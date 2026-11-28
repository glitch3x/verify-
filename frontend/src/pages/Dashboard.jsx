import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Copy,
  Download,
  Trash2,
  ExternalLink,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  QrCode,
  X,
} from 'lucide-react';
import { SOLANA_CLUSTER } from '../config/env';

/**
 * Deterministic visual verification matrix SVG derived from a DID string.
 */
function ProofMatrixSvg({ value }) {
  const size = 9;
  const cells = [];
  let seed = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    seed ^= value.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const bit = ((seed >>> ((x + y * size) % 24)) ^ (x * 7 + y * 13)) & 1;
      const isCorner = (x < 2 && y < 2) || (x > size - 3 && y < 2) || (x < 2 && y > size - 3);
      if (bit === 1 || isCorner) {
        cells.push(<rect key={`${x}-${y}`} x={x * 16 + 8} y={y * 16 + 8} width="14" height="14" rx="2" fill="#000" />);
      }
    }
  }
  return (
    <svg width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="Verifiable credential proof badge" style={{ border: '3px solid #000', borderRadius: '14px', background: '#fff' }}>
      {cells}
    </svg>
  );
}

const Dashboard = ({
  walletConnected,
  walletAddress,
  isRealWallet,
  handleConnect,
  handleConnectDemo,
  enableDemo,
  existingCredentials,
  onRevokeCredential,
  onAnchorCredential,
  onMintSbt,
  onRefreshCredentials,
}) => {
  const { connection } = useConnection();
  const { publicKey } = useWallet();

  const [solBalance, setSolBalance] = useState(null);
  const [balanceError, setBalanceError] = useState('');
  const [revokingDid, setRevokingDid] = useState('');
  const [anchoringDid, setAnchoringDid] = useState('');
  const [mintingDid, setMintingDid] = useState('');
  const [sbtTxByDid, setSbtTxByDid] = useState({});
  const [actionError, setActionError] = useState('');
  const [copiedDid, setCopiedDid] = useState('');
  const [shareCred, setShareCred] = useState(null);

  useEffect(() => {
    if (!walletConnected || !walletAddress) return;
    let active = true;

    async function loadBalance() {
      try {
        setBalanceError('');
        const targetKey = publicKey || new PublicKey(walletAddress);
        const lamports = await connection.getBalance(targetKey);
        if (active) setSolBalance(Number(lamports) / LAMPORTS_PER_SOL);
      } catch {
        if (active) setBalanceError('Unable to reach Solana RPC right now.');
      }
    }

    loadBalance();
    return () => {
      active = false;
    };
  }, [connection, publicKey, walletAddress, walletConnected]);

  useEffect(() => {
    if (!shareCred) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShareCred(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shareCred]);

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDid(text);
      setTimeout(() => setCopiedDid(''), 1800);
    } catch {
      setActionError('Clipboard access is unavailable in this browser.');
    }
  };

  const handleExport = (credential) => {
    const blob = new Blob([JSON.stringify(credential, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${credential.did.replace(/[:/]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRevoke = async (did) => {
    setActionError('');
    setRevokingDid(did);
    try {
      await onRevokeCredential(did);
    } catch (err) {
      setActionError(err?.message || 'Failed to revoke credential.');
    } finally {
      setRevokingDid('');
    }
  };

  const handleAnchor = async (cred) => {
    setActionError('');
    setAnchoringDid(cred.did);
    try {
      await onAnchorCredential(cred);
    } catch (err) {
      setActionError(err?.message || 'Failed to anchor transaction on Solana.');
    } finally {
      setAnchoringDid('');
    }
  };

  const handleMintSbt = async (cred) => {
    if (!onMintSbt) return;
    setActionError('');
    setMintingDid(cred.did);
    try {
      const { txSignature } = await onMintSbt(cred);
      setSbtTxByDid((prev) => ({ ...prev, [cred.did]: txSignature }));
    } catch (err) {
      setActionError(err?.message || 'Unable to mint Token-2022 SBT.');
    } finally {
      setMintingDid('');
    }
  };

  const activeCount = existingCredentials.filter((c) => c.status === 'active').length;
  const revokedCount = existingCredentials.filter((c) => c.status === 'revoked').length;
  const shareUrl = shareCred
    ? `${window.location.origin}/verify-check?did=${encodeURIComponent(shareCred.did)}`
    : '';

  return (
    <div className="page-content" style={{ maxWidth: '1100px', margin: '0 auto', padding: '150px 24px 120px' }}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="hero-title" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)', marginBottom: '16px' }}>
          Identity <span className="highlight-green">Dashboard</span>
        </h1>
        <p className="hero-description" style={{ textAlign: 'left', margin: '0 0 40px' }}>
          Inspect your issued Soulbound DIDs, share verification proofs, export JSON credentials, or revoke compromised keys.
        </p>

        {!walletConnected ? (
          <div className="neobrutal-card" style={{ textAlign: 'center', padding: '56px 32px' }}>
            <Shield size={56} color="var(--primary-purple)" style={{ marginBottom: '20px' }} />
            <h2 style={{ marginBottom: '12px' }}>Connect Your Solana Wallet</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '28px' }}>
              Connect a Wallet Standard wallet (Phantom, Solflare, Backpack) to manage your Verify-ID credentials.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="neobrutal-btn primary" onClick={handleConnect}>
                Connect Solana Wallet
              </button>
              {enableDemo && (
                <button className="neobrutal-btn" onClick={handleConnectDemo}>
                  Use Demo Devnet Wallet
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="features-grid" style={{ marginBottom: '40px' }}>
              <div className="neobrutal-card">
                <span className="feature-tag teal">{SOLANA_CLUSTER.toUpperCase()}</span>
                <h4 style={{ marginTop: '16px' }}>Connected Wallet</h4>
                <p style={{ fontFamily: 'monospace', fontSize: '0.9rem', wordBreak: 'break-all', marginTop: '8px', color: 'var(--text-secondary)' }}>
                  {walletAddress}
                </p>
                <div style={{ marginTop: '12px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700 }}>
                    {solBalance !== null ? `${solBalance.toFixed(4)} SOL` : balanceError || 'Loading balance...'}
                  </span>
                  <a
                    href={`https://explorer.solana.com/address/${walletAddress}?cluster=${SOLANA_CLUSTER}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--primary-purple)', fontWeight: 600 }}
                  >
                    Explorer <ExternalLink size={14} />
                  </a>
                  <Link
                    to={`/u/${walletAddress}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--primary-teal)', fontWeight: 700 }}
                  >
                    Public Profile
                  </Link>
                </div>
              </div>

              <div className="neobrutal-card" style={{ background: 'var(--primary-teal)' }}>
                <h4>Active DIDs</h4>
                <p style={{ fontSize: '3rem', fontWeight: 700, marginTop: '8px' }}>{activeCount}</p>
                <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                  {isRealWallet ? 'Cryptographically wallet-signed' : 'Demo session mode'}
                </p>
              </div>

              <div className="neobrutal-card" style={{ background: 'var(--primary-purple)', color: '#fff' }}>
                <h4 style={{ color: '#fff' }}>Revoked DIDs</h4>
                <p style={{ fontSize: '3rem', fontWeight: 700, marginTop: '8px' }}>{revokedCount}</p>
                <button
                  className="neobrutal-btn"
                  style={{ marginTop: '12px', padding: '8px 14px', fontSize: '0.85rem' }}
                  onClick={onRefreshCredentials}
                >
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>

            {actionError && <div className="verify-error" style={{ marginBottom: '24px' }}>{actionError}</div>}

            {existingCredentials.length === 0 ? (
              <div className="neobrutal-card" style={{ textAlign: 'center' }}>
                <h3>No Credentials Issued Yet</h3>
                <p style={{ color: 'var(--text-secondary)', margin: '12px 0 24px' }}>
                  Complete a Social Proof, KYC, or Asset Verification flow on the home page to mint your first DID.
                </p>
                <Link to="/#verify" className="neobrutal-btn primary" style={{ textDecoration: 'none' }}>
                  Verify Identity Now
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {existingCredentials.map((cred) => {
                  const isActive = cred.status === 'active';
                  return (
                    <div key={cred.did} className="neobrutal-card" style={{ padding: '28px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '10px' }}>
                            <span className={`feature-tag ${isActive ? 'teal' : 'purple'}`}>
                              {cred.status?.toUpperCase() || 'ACTIVE'}
                            </span>
                            <span style={{ fontWeight: 700 }}>{cred.type}</span>
                            <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>({cred.mode})</span>
                          </div>
                          <p style={{ fontWeight: 600, marginBottom: '6px' }}>{cred.claimSummary || cred.type}</p>
                          <p style={{ fontFamily: 'monospace', fontSize: '0.88rem', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                            DID: {cred.did}
                          </p>
                          <p style={{ fontFamily: 'monospace', fontSize: '0.82rem', color: 'var(--text-secondary)', wordBreak: 'break-all', marginTop: '4px' }}>
                            Commitment: {cred.proofCommitment || cred.commitment}
                          </p>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                            Issued: {new Date(cred.issuedAt).toLocaleString()}
                            {cred.expiresAt ? ` • Expires: ${new Date(cred.expiresAt).toLocaleDateString()}` : ''}
                          </p>
                        </div>

                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          {isActive && isRealWallet && !cred.onChainConfirmed && onAnchorCredential && (
                            <button
                              className="neobrutal-btn primary"
                              style={{ padding: '10px 14px' }}
                              disabled={anchoringDid === cred.did}
                              onClick={() => handleAnchor(cred)}
                            >
                              {anchoringDid === cred.did ? 'Anchoring...' : 'Anchor On-Chain'}
                            </button>
                          )}
                          {cred.onChainConfirmed && cred.txSignature && (
                            <a
                              href={`https://explorer.solana.com/tx/${cred.txSignature}?cluster=${SOLANA_CLUSTER}`}
                              target="_blank"
                              rel="noreferrer"
                              className="neobrutal-btn"
                              style={{ padding: '10px 14px', textDecoration: 'none', color: '#047857' }}
                            >
                              <ExternalLink size={16} /> On-Chain Tx
                            </a>
                          )}
                          {isActive && isRealWallet && cred.onChainConfirmed && onMintSbt && !sbtTxByDid[cred.did] && (
                            <button
                              className="neobrutal-btn primary"
                              style={{ padding: '10px 14px' }}
                              disabled={mintingDid === cred.did}
                              onClick={() => handleMintSbt(cred)}
                            >
                              {mintingDid === cred.did ? 'Minting SBT...' : 'Mint SBT Badge'}
                            </button>
                          )}
                          {sbtTxByDid[cred.did] && (
                            <a
                              href={`https://explorer.solana.com/tx/${sbtTxByDid[cred.did]}?cluster=${SOLANA_CLUSTER}`}
                              target="_blank"
                              rel="noreferrer"
                              className="neobrutal-btn"
                              style={{ padding: '10px 14px', textDecoration: 'none', color: 'var(--primary-purple)' }}
                            >
                              <ExternalLink size={16} /> SBT Minted
                            </a>
                          )}
                          <button className="neobrutal-btn" style={{ padding: '10px 14px' }} onClick={() => setShareCred(cred)}>
                            <QrCode size={16} /> Share Proof
                          </button>
                          <button className="neobrutal-btn" style={{ padding: '10px 14px' }} onClick={() => handleCopy(cred.did)}>
                            {copiedDid === cred.did ? <CheckCircle size={16} /> : <Copy size={16} />}
                            {copiedDid === cred.did ? 'Copied' : 'Copy DID'}
                          </button>
                          <button className="neobrutal-btn" style={{ padding: '10px 14px' }} onClick={() => handleExport(cred)}>
                            <Download size={16} /> Export JSON
                          </button>
                          {isActive ? (
                            <button
                              className="neobrutal-btn secondary"
                              style={{ padding: '10px 14px' }}
                              disabled={revokingDid === cred.did}
                              onClick={() => handleRevoke(cred.did)}
                            >
                              <Trash2 size={16} />
                              {revokingDid === cred.did ? 'Revoking...' : 'Revoke'}
                            </button>
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#991b1b', fontWeight: 700 }}>
                              <AlertTriangle size={16} /> {cred.status === 'expired' ? 'Expired' : 'Revoked'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </motion.div>

      <AnimatePresence>
        {shareCred && (
          <motion.div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-proof-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShareCred(null)}
          >
            <motion.div
              className="neobrutal-card modal-card"
              style={{ textAlign: 'center' }}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 id="share-proof-title">Share Verification Proof</h3>
                <button className="neobrutal-btn" style={{ padding: '8px 12px' }} aria-label="Close share proof modal" onClick={() => setShareCred(null)}>
                  <X size={18} />
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
                <ProofMatrixSvg value={shareCred.did} />
              </div>
              <p style={{ fontWeight: 700, marginBottom: '8px' }}>{shareCred.claimSummary || shareCred.type}</p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', wordBreak: 'break-all', marginBottom: '20px' }}>
                {shareUrl}
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button className="neobrutal-btn primary" onClick={() => handleCopy(shareUrl)}>
                  {copiedDid === shareUrl ? <CheckCircle size={16} /> : <Copy size={16} />}
                  {copiedDid === shareUrl ? 'Link Copied' : 'Copy Verifier Link'}
                </button>
                <Link
                  to={`/verify-check?did=${encodeURIComponent(shareCred.did)}`}
                  className="neobrutal-btn"
                  style={{ textDecoration: 'none' }}
                  onClick={() => setShareCred(null)}
                >
                  Open in Verifier
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
