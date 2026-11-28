import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, CheckCircle, XCircle, Shield } from 'lucide-react';
import { fetchVerificationStatus, lookupDid } from '../api/verifyApi';

const VerifyCheck = () => {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('did') || searchParams.get('wallet') || '';

  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const runLookup = useCallback(async (rawInput) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setError('Enter a Solana wallet address or did:sol identifier.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      if (trimmed.startsWith('did:')) {
        const data = await lookupDid(trimmed);
        setResult({
          kind: 'did',
          verified: data.valid,
          status: data.status,
          credentials: data.credential ? [data.credential] : [],
        });
      } else {
        const data = await fetchVerificationStatus(trimmed);
        setResult({
          kind: 'wallet',
          verified: data.verified,
          status: data.verified ? 'active' : 'unverified',
          credentials: data.credentials || [],
        });
      }
    } catch (err) {
      setError(err?.message || 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (!trimmed) return;
    let active = true;

    const promise = trimmed.startsWith('did:')
      ? lookupDid(trimmed).then((data) => ({
          kind: 'did',
          verified: data.valid,
          status: data.status,
          credentials: data.credential ? [data.credential] : [],
        }))
      : fetchVerificationStatus(trimmed).then((data) => ({
          kind: 'wallet',
          verified: data.verified,
          status: data.verified ? 'active' : 'unverified',
          credentials: data.credentials || [],
        }));

    promise
      .then((res) => {
        if (active) {
          setError('');
          setResult(res);
        }
      })
      .catch((err) => {
        if (active) {
          setResult(null);
          setError(err?.message || 'Lookup failed.');
        }
      });

    return () => {
      active = false;
    };
  }, [initialQuery]);

  const handleLookup = (e) => {
    e.preventDefault();
    runLookup(query);
  };

  return (
    <div className="page-content" style={{ maxWidth: '900px', margin: '0 auto', padding: '150px 24px 120px' }}>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="hero-title" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)', marginBottom: '16px' }}>
          Public <span className="highlight-green">Verifier</span>
        </h1>
        <p className="hero-description" style={{ textAlign: 'left', margin: '0 0 36px' }}>
          Verify whether any Solana wallet address or Verify-ID DID holds an active, non-revoked credential.
        </p>

        <form onSubmit={handleLookup} className="neobrutal-card" style={{ marginBottom: '32px' }}>
          <label htmlFor="verifier-query" style={{ display: 'block', fontWeight: 700, marginBottom: '12px' }}>
            Wallet Address or DID
          </label>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <input
              id="verifier-query"
              type="text"
              className="verify-input"
              style={{ flex: 1, minWidth: '240px' }}
              placeholder="e.g. 7xKX... or did:sol:devnet:..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="neobrutal-btn primary" disabled={loading}>
              <Search size={18} /> {loading ? 'Checking...' : 'Check Status'}
            </button>
          </div>
          {error && <div className="verify-error">{error}</div>}
        </form>

        {result && (
          <div className="neobrutal-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
              {result.verified ? (
                <CheckCircle size={36} color="var(--primary-teal)" />
              ) : (
                <XCircle size={36} color="#dc2626" />
              )}
              <div>
                <h3>{result.verified ? 'Valid Active Identity' : 'Not Verified / Inactive'}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                  Status: <strong>{result.status.toUpperCase()}</strong> • {result.credentials.length} record(s) found
                </p>
              </div>
            </div>

            {result.credentials.map((cred) => (
              <div key={cred.did} className="receipt-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
                    <Shield size={16} color="var(--primary-teal)" /> {cred.type}
                  </span>
                  <span className={`feature-tag ${cred.status === 'active' ? 'teal' : 'purple'}`}>{cred.status}</span>
                </div>
                <div><strong>Claim:</strong> {cred.claimSummary || cred.type}</div>
                <div><strong>DID:</strong> <code>{cred.did}</code></div>
                <div><strong>Commitment:</strong> <code>{cred.proofCommitment || cred.commitment}</code></div>
                <div><strong>Issued:</strong> {new Date(cred.issuedAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default VerifyCheck;
