import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CheckCircle,
  Copy,
  Edit3,
  ExternalLink,
  Search,
  Shield,
  User,
  XCircle,
} from 'lucide-react';
import { fetchVerificationStatus } from '../api/verifyApi';
import { SOLANA_CLUSTER } from '../config/env';

const CREDENTIAL_TIERS = [
  {
    type: 'Social Proof',
    label: 'Social Identity',
    desc: 'Cryptographic binding to a verified email or social handle.',
  },
  {
    type: 'Proof of Humanity',
    label: 'Proof of Humanity',
    desc: 'Zero-PII webcam face liveness & voice-guided anti-bot humanity commitment.',
  },
  {
    type: 'Asset Verification',
    label: 'On-Chain Asset Tier',
    desc: 'Verified Solana RPC balance threshold proof without exposing full holdings.',
  },
];

const Profile = ({ walletConnected, walletAddress, handleConnect, onUpdateProfile }) => {
  const { walletAddress: paramWallet } = useParams();
  const navigate = useNavigate();

  const targetWallet = (paramWallet || walletAddress || '').trim();
  const [lookupInput, setLookupInput] = useState(paramWallet || '');
  const [profileState, setProfileState] = useState({ wallet: '', data: null, error: '' });
  const [copiedKey, setCopiedKey] = useState('');

  // Wallet-signed profile edit state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editBadge, setEditBadge] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!targetWallet) return;

    let active = true;

    fetchVerificationStatus(targetWallet)
      .then((data) => {
        if (active) setProfileState({ wallet: targetWallet, data, error: '' });
      })
      .catch((err) => {
        if (active) {
          setProfileState({
            wallet: targetWallet,
            data: null,
            error: err?.message || 'Unable to load profile for this wallet.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [targetWallet]);

  const loading = Boolean(targetWallet && profileState.wallet !== targetWallet);
  const profileData = profileState.wallet === targetWallet ? profileState.data : null;
  const error = profileState.wallet === targetWallet ? profileState.error : '';

  const isOwner = Boolean(walletConnected && walletAddress && targetWallet && walletAddress === targetWallet);
  const customProfile = profileData?.profile || null;

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = lookupInput.trim();
    if (!trimmed) return;
    navigate(`/u/${encodeURIComponent(trimmed)}`);
  };

  const openEditor = () => {
    setEditName(customProfile?.displayName || '');
    setEditBio(customProfile?.bio || '');
    setEditBadge(customProfile?.primaryBadge || '');
    setSaveError('');
    setEditing(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!onUpdateProfile) return;
    setSaving(true);
    setSaveError('');
    try {
      const updated = await onUpdateProfile({
        displayName: editName,
        bio: editBio,
        primaryBadge: editBadge,
      });
      setProfileState((prev) => ({
        ...prev,
        data: prev.data ? { ...prev.data, profile: updated } : prev.data,
      }));
      setEditing(false);
    } catch (err) {
      setSaveError(err?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const credentials = profileData?.credentials || [];
  const activeCredentials = credentials.filter((c) => c.status === 'active');
  const primaryDid = activeCredentials[0]?.did || credentials[0]?.did || null;
  const shareUrl =
    typeof window !== 'undefined' && targetWallet
      ? `${window.location.origin}/u/${targetWallet}`
      : '';

  return (
    <div className="page-content" style={{ maxWidth: '1040px', margin: '0 auto', padding: '150px 24px 120px' }}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '20px', flexWrap: 'wrap', marginBottom: '32px' }}>
          <div>
            <h1 className="hero-title" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)', marginBottom: '12px' }}>
              Identity <span className="highlight-purple">Profile</span>
            </h1>
            <p className="hero-description" style={{ textAlign: 'left', margin: 0 }}>
              Shareable Web3 passport synced with Solana credentials and cross-platform APIs.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="verify-input"
              style={{ minWidth: '250px' }}
              placeholder="View any Solana wallet..."
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
            />
            <button type="submit" className="neobrutal-btn secondary">
              <Search size={16} /> Open
            </button>
          </form>
        </div>

        {!targetWallet ? (
          <div className="neobrutal-card" style={{ textAlign: 'center', padding: '56px 32px' }}>
            <User size={52} color="var(--primary-purple)" style={{ marginBottom: '16px' }} />
            <h2 style={{ marginBottom: '12px' }}>No Wallet Selected</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '28px' }}>
              Connect your Solana wallet to view your Verify-ID passport, or paste any wallet address above.
            </p>
            {!walletConnected && (
              <button className="neobrutal-btn primary" onClick={handleConnect}>
                Connect Wallet
              </button>
            )}
          </div>
        ) : loading ? (
          <div className="neobrutal-card" style={{ textAlign: 'center', padding: '48px' }}>
            <p style={{ fontWeight: 700 }}>Loading identity profile...</p>
          </div>
        ) : error ? (
          <div className="verify-error">{error}</div>
        ) : (
          <>
            <div className="neobrutal-card" style={{ marginBottom: '32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '20px', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '260px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
                    {profileData?.verified ? (
                      <span className="feature-tag teal" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle size={14} /> VERIFIED IDENTITY
                      </span>
                    ) : (
                      <span className="feature-tag" style={{ background: '#fee2e2', color: '#991b1b', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <XCircle size={14} /> UNVERIFIED
                      </span>
                    )}
                    <span className="feature-tag purple">{SOLANA_CLUSTER.toUpperCase()}</span>
                    {customProfile?.primaryBadge && (
                      <span className="feature-tag" style={{ background: '#fef3c7', color: '#92400e' }}>
                        {customProfile.primaryBadge}
                      </span>
                    )}
                  </div>

                  {customProfile?.displayName && (
                    <h2 style={{ fontSize: '1.8rem', marginBottom: '6px' }}>
                      {customProfile.displayName}
                    </h2>
                  )}

                  {customProfile?.bio && (
                    <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '12px', lineHeight: 1.5 }}>
                      {customProfile.bio}
                    </p>
                  )}

                  <p style={{ fontFamily: 'monospace', fontSize: '1rem', wordBreak: 'break-all', marginBottom: '8px', fontWeight: 700 }}>
                    {targetWallet}
                  </p>
                  {primaryDid && (
                    <p style={{ fontFamily: 'monospace', fontSize: '0.88rem', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>
                      Primary DID: {primaryDid}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {isOwner && (
                    <button className="neobrutal-btn primary" onClick={openEditor}>
                      <Edit3 size={16} /> Edit Profile
                    </button>
                  )}
                  <button
                    className="neobrutal-btn"
                    onClick={() => handleCopy(shareUrl, 'share')}
                  >
                    <Copy size={16} /> {copiedKey === 'share' ? 'Link Copied' : 'Share Profile'}
                  </button>
                  <a
                    className="neobrutal-btn secondary"
                    href={`https://explorer.solana.com/address/${targetWallet}?cluster=${SOLANA_CLUSTER}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Explorer <ExternalLink size={16} />
                  </a>
                </div>
              </div>

              {editing && (
                <form
                  onSubmit={handleSaveProfile}
                  style={{ marginTop: '24px', paddingTop: '24px', borderTop: '2px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '14px' }}
                >
                  <h3 style={{ fontSize: '1.15rem' }}>Customize Public Profile (Wallet-Signed)</h3>
                  {saveError && <div className="verify-error">{saveError}</div>}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    <div>
                      <label htmlFor="profile-name" style={{ fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                        Display Name
                      </label>
                      <input
                        id="profile-name"
                        type="text"
                        maxLength={48}
                        className="verify-input"
                        placeholder="e.g. Alex • Solana Builder"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="profile-badge" style={{ fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                        Primary Badge
                      </label>
                      <select
                        id="profile-badge"
                        className="verify-input"
                        value={editBadge}
                        onChange={(e) => setEditBadge(e.target.value)}
                      >
                        <option value="">None</option>
                        <option value="Verified Human">Verified Human</option>
                        <option value="Solana Builder">Solana Builder</option>
                        <option value="KYC 18+">KYC 18+</option>
                        <option value="Asset Holder">Asset Holder</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="profile-bio" style={{ fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                      Short Bio
                    </label>
                    <textarea
                      id="profile-bio"
                      rows={3}
                      maxLength={200}
                      className="verify-input"
                      placeholder="Tell protocols and communities who you are (zero PII required)..."
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="submit" className="neobrutal-btn primary" disabled={saving}>
                      {saving ? 'Signing & Saving...' : 'Sign & Save Profile'}
                    </button>
                    <button type="button" className="neobrutal-btn" onClick={() => setEditing(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            <h3 style={{ marginBottom: '16px', fontSize: '1.4rem' }}>Verification Badges</h3>
            <div className="features-grid" style={{ marginBottom: '36px' }}>
              {CREDENTIAL_TIERS.map((tier) => {
                const match =
                  credentials.find((c) => c.type === tier.type && c.status === 'active') ||
                  credentials.find((c) => c.type === tier.type);
                const isActive = match?.status === 'active';

                return (
                  <div
                    key={tier.type}
                    className="neobrutal-card"
                    style={{
                      background: isActive ? '#f0fdfa' : '#fff',
                      opacity: match ? 1 : 0.78,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <span className={`feature-tag ${isActive ? 'teal' : 'purple'}`}>
                        {isActive ? 'ACTIVE' : match ? match.status.toUpperCase() : 'NOT ISSUED'}
                      </span>
                      <Shield size={18} color={isActive ? 'var(--primary-teal)' : '#94a3b8'} />
                    </div>
                    <h4 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>{tier.label}</h4>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '12px' }}>
                      {match?.claimSummary || tier.desc}
                    </p>
                    {match && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        <div>Mode: {match.mode}</div>
                        <div>Expires: {new Date(match.expiresAt).toLocaleDateString()}</div>
                        <div>On-chain: {match.onChainConfirmed ? `Confirmed (slot ${match.onChainSlot})` : 'Off-chain signed'}</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="neobrutal-card" style={{ background: '#0f172a', color: '#fff' }}>
              <h3 style={{ color: '#fff', marginBottom: '10px' }}>Sync This Profile in Your Exchange, Wallet, or dApp</h3>
              <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.95rem', marginBottom: '16px' }}>
                External platforms never need manual lookup—query the Verify-ID API or read the Solana PDA directly:
              </p>
              <pre style={{ background: '#020617', padding: '16px', borderRadius: '10px', overflowX: 'auto', fontSize: '0.85rem', color: '#5eead4' }}>
{`// 1. Exchange / Backend API check
GET /api/verify/status/${targetWallet}

// 2. Direct Solana PDA lookup (Zero API)
seeds = ["verify_id", "${targetWallet}", [0|1|2]]`}
              </pre>
              <div style={{ marginTop: '16px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <Link to="/docs" className="neobrutal-btn primary">
                  Read Integration Docs
                </Link>
                {isOwner && (
                  <Link to="/dashboard" className="neobrutal-btn">
                    Manage in Dashboard
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
};

export default Profile;
