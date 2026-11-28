import { useEffect, useMemo, useState } from 'react';
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { clusterApiUrl } from '@solana/web3.js';
import {
  SolanaMobileWalletAdapter,
  createDefaultAddressSelector,
  createDefaultAuthorizationResultCache,
  createDefaultWalletNotFoundHandler,
} from '@solana-mobile/wallet-adapter-mobile';
import '@solana/wallet-adapter-react-ui/styles.css';
import { SOLANA_CLUSTER, SOLANA_RPC_URL, WALLETCONNECT_PROJECT_ID } from '../config/env';

/**
 * Provides configurable Solana RPC connection and a full wallet adapter stack:
 *   - Wallet Standard auto-discovery (Phantom, Solflare, Backpack, browser extensions)
 *   - WalletConnect QR-code modal (desktop -> mobile, lazy-loaded when VITE_WALLETCONNECT_PROJECT_ID is set)
 *   - Solana Mobile Wallet Adapter (Android deep-link, Saga / Seeker / Phantom Mobile)
 */
export function SolanaProviders({ children }) {
  const endpoint = useMemo(() => SOLANA_RPC_URL || clusterApiUrl(SOLANA_CLUSTER), []);
  const [wcAdapter, setWcAdapter] = useState(null);

  useEffect(() => {
    if (!WALLETCONNECT_PROJECT_ID) return;
    let cancelled = false;

    import('@walletconnect/solana-adapter')
      .then(({ WalletConnectWalletAdapter }) => {
        if (cancelled) return;
        setWcAdapter(
          new WalletConnectWalletAdapter({
            network:
              SOLANA_CLUSTER === 'mainnet-beta'
                ? WalletAdapterNetwork.Mainnet
                : WalletAdapterNetwork.Devnet,
            options: {
              projectId: WALLETCONNECT_PROJECT_ID,
              metadata: {
                name: 'Verify-ID',
                description: 'Decentralized identity & Soulbound credentials on Solana',
                url: window.location.origin,
                icons: [`${window.location.origin}/favicon.ico`],
              },
            },
          }),
        );
      })
      .catch(() => {
        // Ignore optional WalletConnect load failures
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const wallets = useMemo(() => {
    const list = [];

    if (wcAdapter) {
      list.push(wcAdapter);
    }

    if (typeof window !== 'undefined') {
      list.push(
        new SolanaMobileWalletAdapter({
          addressSelector: createDefaultAddressSelector(),
          appIdentity: {
            name: 'Verify-ID',
            uri: window.location.origin,
            icon: '/favicon.ico',
          },
          authorizationResultCache: createDefaultAuthorizationResultCache(),
          chain: SOLANA_CLUSTER === 'mainnet-beta' ? 'solana:mainnet' : 'solana:devnet',
          onWalletNotFound: createDefaultWalletNotFoundHandler(),
        }),
      );
    }

    return list;
  }, [wcAdapter]);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
