import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';

const NotFound = () => (
  <div className="page-content" style={{ minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '140px 24px 80px' }}>
    <div className="neobrutal-card" style={{ maxWidth: '540px', textAlign: 'center' }}>
      <Shield size={56} color="var(--primary-purple)" style={{ marginBottom: '16px' }} />
      <h1 style={{ fontSize: '4rem', marginBottom: '12px' }}>404</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '28px' }}>
        This Verify-ID route could not be found.
      </p>
      <Link to="/" className="neobrutal-btn primary" style={{ textDecoration: 'none' }}>
        Return Home
      </Link>
    </div>
  </div>
);

export default NotFound;
