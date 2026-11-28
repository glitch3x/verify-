import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle, Gift, Lock, Shield, Unlock, Vote, XCircle } from 'lucide-react';
import { fetchVerificationStatus } from '../api/verifyApi';

const GateDemo = ({ walletConnected, walletAddress, handleConnect }) => {
  const [scenario, setScenario] = useState('airdrop'); // 'airdrop' | 'dao'
  const [requireHumanity, setRequireHumanity] = useState(false);
  const [statusState, setStatusState] = useState({ wallet: '', data: null, error: '' });
  const [claimed, setClaimed] = useState(false);
  const [votedOption, setVotedOption] = useState('');

  useEffect(() => {
    if (!walletAddress) return;
    let active = true;

    fetchVerificationStatus(walletAddress)
      .then((data) => {
        if (active) setStatusState({ wallet: walletAddress, data, error: '' });
      })
      .catch((err) => {
        if (active) {
          setStatusState({
            wallet: walletAddress,
            data: null,
            error: err?.message || 'Unable to check verification status.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [walletAddress]);

  const loading = Boolean(walletAddress && statusState.wallet !== walletAddress);
  const statusData = statusState.wallet === walletAddress ? statusState.data : null;
  const activeCredentials = (statusData?.credentials || []).filter((c) => c.status === 'active');
  const hasHumanity = activeCredentials.some(
    (c) => c.type === 'Proof of Humanity' || c.type === 'Real Identity (KYC)',
  );
  const isAllowed = requireHumanity ? hasHumanity : activeCredentials.length > 0;

  return (
    <div className="page-content" style={{ maxWidth: '980px', margin: '0 auto', padding: '150px 24px 120px' }}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <span className="feature-tag teal" style={{ marginBottom: '12px', display: 'inline-block' }}>
          LIVE PARTNER INTEGRATION DEMO
        </span>
        <h1 className="hero-title" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)', marginBottom: '12px' }}>
          Use Your <span className="highlight-green">Verified ID</span>
        </h1>
        <p className="hero-description" style={{ textAlign: 'left', margin: '0 0 32px' }}>
          See how an external Solana airdrop, launchpad, or DAO blocks bots and unlocks instantly for verified wallets.
        </p>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px', alignItems: 'center' }}>
          <button
            type="button"
            className={`neobrutal-btn ${scenario === 'airdrop' ? 'primary' : ''}`}
            onClick={() => setScenario('airdrop')}
          >
            <Gift size={16} /> Airdrop Claim Gate
          </button>
          <button
            type="button"
            className={`neobrutal-btn ${scenario === 'dao' ? 'primary' : ''}`}
            onClick={() => setScenario('dao')}
          >
            <Vote size={16} /> DAO 1-Human-1-Vote
          </button>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, marginLeft: 'auto' }}>
            <input
              type="checkbox"
              checked={requireHumanity}
              onChange={(e) => setRequireHumanity(e.target.checked)}
            />
            Require Proof of Humanity (Face + Voice)
          </label>
        </div>

        <div className="neobrutal-card" style={{ marginBottom: '32px' }}>
          {!walletConnected ? (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <Lock size={44} color="var(--primary-purple)" style={{ marginBottom: '14px' }} />
              <h2 style={{ marginBottom: '10px' }}>Connect a Wallet to Test the Gate</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '22px' }}>
                Connect an unverified wallet to see it blocked, or your verified wallet to unlock the claim.
              </p>
              <button type="button" className="neobrutal-btn primary" onClick={handleConnect}>
                Connect Wallet
              </button>
            </div>
          ) : loading ? (
            <p style={{ fontWeight: 700, textAlign: 'center', padding: '24px' }}>
              Checking Verify-ID status for {walletAddress.slice(0, 6)}...
            </p>
          ) : statusState.error ? (
            <div className="verify-error">{statusState.error}</div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {isAllowed ? (
                    <CheckCircle size={24} color="#047857" />
                  ) : (
                    <XCircle size={24} color="#dc2626" />
                  )}
                  <strong style={{ fontSize: '1.15rem' }}>
                    {isAllowed ? 'Access Granted — Verified Wallet' : 'Blocked — Verification Required'}
                  </strong>
                </div>
                <span className={`feature-tag ${isAllowed ? 'teal' : 'purple'}`}>
                  {activeCredentials.length} ACTIVE BADGE{activeCredentials.length === 1 ? '' : 'S'}
                </span>
              </div>

              {!isAllowed ? (
                <div style={{ background: '#fef2f2', border: '2px solid #fecaca', borderRadius: '12px', padding: '20px' }}>
                  <p style={{ color: '#991b1b', fontWeight: 600, marginBottom: '16px' }}>
                    {requireHumanity
                      ? 'This partner gate requires an active Proof of Humanity (Face + Voice) credential to prevent Sybil bots.'
                      : 'This wallet does not hold any active Verify-ID credential yet.'}
                  </p>
                  <Link
                    to={`/?type=${encodeURIComponent(requireHumanity ? 'Proof of Humanity' : 'Social Proof')}#verify`}
                    className="neobrutal-btn primary"
                  >
                    <Shield size={16} /> Verify with Verify-ID Now
                  </Link>
                </div>
              ) : scenario === 'airdrop' ? (
                <div style={{ background: '#f0fdfa', border: '2px solid #99f6e4', borderRadius: '12px', padding: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                    <Unlock size={20} color="#047857" />
                    <h3 style={{ margin: 0 }}>Ecosystem Airdrop Unlocked: 250 VFY</h3>
                  </div>
                  <p style={{ color: 'var(--text-secondary)', marginBottom: '18px' }}>
                    Verified via <strong>{activeCredentials[0]?.did}</strong> — Sybil nullifier prevents claiming twice.
                  </p>
                  {claimed ? (
                    <div className="receipt-box" style={{ marginTop: 0, background: '#fff' }}>
                      <strong>Claim Simulated!</strong> Wallet <code>{walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}</code> claimed 250 VFY.
                    </div>
                  ) : (
                    <button type="button" className="neobrutal-btn primary" onClick={() => setClaimed(true)}>
                      <Gift size={16} /> Claim 250 VFY Airdrop
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ background: '#f5f3ff', border: '2px solid #ddd6fe', borderRadius: '12px', padding: '24px' }}>
                  <h3 style={{ marginBottom: '8px' }}>Proposal #14: Solana Ecosystem Grants</h3>
                  <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
                    1 Verified Human = 1 Vote. Your vote is gated by your active Verify-ID credential.
                  </p>
                  {votedOption ? (
                    <div className="receipt-box" style={{ marginTop: 0, background: '#fff' }}>
                      <strong>Vote Recorded:</strong> You voted <strong>{votedOption}</strong> with DID <code>{activeCredentials[0]?.did}</code>.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      <button type="button" className="neobrutal-btn primary" onClick={() => setVotedOption('Yes — Approve')}>
                        Vote Yes
                      </button>
                      <button type="button" className="neobrutal-btn secondary" onClick={() => setVotedOption('No — Reject')}>
                        Vote No
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="neobrutal-card" style={{ background: '#0f172a', color: '#fff' }}>
          <h3 style={{ color: '#fff', marginBottom: '10px' }}>How Partner Apps Implement This in 4 Lines</h3>
          <pre style={{ background: '#020617', padding: '16px', borderRadius: '10px', overflowX: 'auto', fontSize: '0.85rem', color: '#5eead4' }}>
{`const { verified, credentials } = await checkStatus(wallet.publicKey.toBase58());
if (!verified) return verify({ verificationType: 'Proof of Humanity' }); // opens Verify-ID popup
// Wallet is verified -> unlock airdrop claim or DAO vote!`}
          </pre>
        </div>
      </motion.div>
    </div>
  );
};

export default GateDemo;
