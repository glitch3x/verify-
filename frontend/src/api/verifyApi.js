import { API_BASE_URL } from '../config/env';

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Backend API is unreachable (set VITE_API_URL to your deployed backend).');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export function fetchHealth() {
  return requestJson('/health');
}

export function fetchNetworkStats() {
  return requestJson('/network/stats');
}

export function requestChallenge({ walletAddress, verificationType, claimSummary, proofCommitment, nullifier, action = 'issue', did }) {
  return requestJson('/verify/challenge', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, verificationType, claimSummary, proofCommitment, nullifier, action, did }),
  });
}

export function submitVerification({ walletAddress, challengeId, signatureBase64, mode, txSignature }) {
  return requestJson('/verify/submit', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, challengeId, signatureBase64, mode, txSignature }),
  });
}

export function confirmOnChainTx({ did, walletAddress, txSignature }) {
  return requestJson('/verify/confirm-tx', {
    method: 'POST',
    body: JSON.stringify({ did, walletAddress, txSignature }),
  });
}

export function revokeCredential({ walletAddress, did, challengeId, signatureBase64, mode }) {
  return requestJson('/verify/revoke', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, did, challengeId, signatureBase64, mode }),
  });
}

export function fetchVerificationStatus(walletAddress) {
  return requestJson(`/verify/status/${encodeURIComponent(walletAddress)}`);
}

export function lookupDid(did) {
  return requestJson(`/verify/did/${encodeURIComponent(did)}`);
}

export function requestCrossChainAttestation({ solanaWallet, evmWallet, did, evmChainId = 8453 }) {
  return requestJson('/crosschain/attest', {
    method: 'POST',
    body: JSON.stringify({ solanaWallet, evmWallet, did, evmChainId }),
  });
}

export function sendOtp({ walletAddress, provider, target }) {
  return requestJson('/otp/send', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, provider, target }),
  });
}

export function verifyOtp({ walletAddress, otpId, code }) {
  return requestJson('/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, otpId, code }),
  });
}

export function updateProfile({ walletAddress, displayName, bio, primaryBadge, challengeId, signatureBase64, mode }) {
  return requestJson('/profile/update', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, displayName, bio, primaryBadge, challengeId, signatureBase64, mode }),
  });
}

export function verifyWebWithFirecrawl({ walletAddress, url, requireWalletMatch = false }) {
  return requestJson('/verify/firecrawl', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, url, requireWalletMatch }),
  });
}

export function speakWithElevenLabs({ text }) {
  return requestJson('/voice/speak', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}
