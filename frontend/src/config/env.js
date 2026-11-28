export const SOLANA_CLUSTER = import.meta.env.VITE_SOLANA_CLUSTER || 'devnet';

export const SOLANA_RPC_URL = import.meta.env.VITE_SOLANA_RPC_URL || '';

export const VERIFY_ID_PROGRAM_ID =
  import.meta.env.VITE_PROGRAM_ID || '8Fu5G9CZg327MuGpBeMtfXT9dvtzrjSVZ8KfhKgp99U1';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export const ENABLE_DEMO =
  import.meta.env.VITE_ENABLE_DEMO !== undefined
    ? import.meta.env.VITE_ENABLE_DEMO === 'true'
    : import.meta.env.DEV;

/** WalletConnect / Reown project ID — get a free one at https://cloud.reown.com */
export const WALLETCONNECT_PROJECT_ID = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || '';
