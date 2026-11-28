import { useMemo } from 'react';
import { VerifyContext } from './VerifyContext.js';

/**
 * Provides Verify-ID configuration (API URL, Verify-ID web app URL, optional on-chain Program ID & RPC).
 */
export function VerifyProvider({
  children,
  apiUrl = '/api',
  verifyAppUrl = typeof window !== 'undefined' ? window.location.origin : 'https://verify-id.app',
  programId = '',
  rpcUrl = 'https://api.devnet.solana.com',
}) {
  const value = useMemo(
    () => ({ apiUrl, verifyAppUrl, programId, rpcUrl }),
    [apiUrl, verifyAppUrl, programId, rpcUrl],
  );

  return <VerifyContext.Provider value={value}>{children}</VerifyContext.Provider>;
}
