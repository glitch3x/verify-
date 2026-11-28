import { useCallback, useContext, useState } from 'react';
import { VerifyContext } from './VerifyContext.js';
import { fetchWalletVerification, fetchOnChainCredential } from './client.js';

/**
 * React hook to check existing Verify-ID credentials or prompt the user to verify via popup/redirect.
 */
export function useVerify() {
  const config = useContext(VerifyContext);
  if (!config) {
    throw new Error('useVerify must be used inside <VerifyProvider>.');
  }

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [credential, setCredential] = useState(null);

  const checkStatus = useCallback(
    async (walletAddress, { verificationType, preferOnChain = false } = {}) => {
      if (!walletAddress) throw new Error('walletAddress is required.');
      setLoading(true);
      setError('');
      try {
        if (preferOnChain && config.programId) {
          const onChain = await fetchOnChainCredential({
            rpcUrl: config.rpcUrl,
            programId: config.programId,
            walletAddress,
            verificationType,
          });
          return onChain;
        }
        const status = await fetchWalletVerification({
          apiUrl: config.apiUrl,
          walletAddress,
          verificationType,
        });
        if (status.credentials[0]) {
          setCredential(status.credentials[0]);
        }
        return status;
      } catch (err) {
        setError(err?.message || 'Verification check failed.');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [config.apiUrl, config.programId, config.rpcUrl],
  );

  const verify = useCallback(
    async (walletAddress, { verificationType = 'Social Proof', mode = 'popup', timeoutMs = 180_000 } = {}) => {
      setLoading(true);
      setError('');

      try {
        if (walletAddress) {
          const existing = await fetchWalletVerification({
            apiUrl: config.apiUrl,
            walletAddress,
            verificationType,
          });
          if (existing.verified && existing.credentials[0]) {
            setCredential(existing.credentials[0]);
            return existing.credentials[0];
          }
        }

        const targetOrigin = new URL(config.verifyAppUrl).origin;
        const url = new URL(config.verifyAppUrl);
        url.searchParams.set('returnTo', window.location.origin);
        url.searchParams.set('type', verificationType);
        url.hash = 'verify';

        if (mode === 'redirect') {
          window.location.assign(url.toString());
          return null;
        }

        url.searchParams.set('popup', '1');
        const popup = window.open(url.toString(), 'verify-id-flow', 'width=520,height=740');
        if (!popup) {
          throw new Error('Popup blocked. Allow popups or pass { mode: "redirect" }.');
        }

        const issued = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            cleanup();
            reject(new Error('Verification timed out.'));
          }, timeoutMs);

          const pollClosed = setInterval(() => {
            if (popup.closed) {
              cleanup();
              reject(new Error('Verification window closed before completion.'));
            }
          }, 500);

          function onMessage(event) {
            if (event.origin !== targetOrigin) return;
            if (event.data?.type === 'VERIFY_ID_ISSUED' && event.data.credential) {
              cleanup();
              popup.close();
              resolve(event.data.credential);
            }
          }

          function cleanup() {
            clearTimeout(timer);
            clearInterval(pollClosed);
            window.removeEventListener('message', onMessage);
          }

          window.addEventListener('message', onMessage);
        });

        setCredential(issued);
        return issued;
      } catch (err) {
        setError(err?.message || 'Verification failed.');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [config.apiUrl, config.verifyAppUrl],
  );

  return { verify, checkStatus, credential, loading, error };
}
