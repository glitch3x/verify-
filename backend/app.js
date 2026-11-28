import http from 'node:http';
import crypto from 'node:crypto';
import { parseSolanaPublicKey, verifySolanaSignature, createCommitmentHash } from './crypto.js';
import { createDataLayer } from './db/store.js';
import { createIssuerSigner } from './issuer.js';
import { getProviderConfig, buildAuthorizeUrl, exchangeOAuthCode } from './oauth.js';
import { verifyWebhookSignature, buildKycWebhookRecord } from './webhooks.js';
import { createSolanaIndexer } from './indexer.js';
import { buildCrossChainAttestation, verifyCrossChainAttestation } from './crosschain.js';
import { verifyWebProofWithFirecrawl, synthesizeVoiceWithElevenLabs } from './integrations.js';

const CHALLENGE_TTL_SECONDS = 300;
const VALID_TYPES = new Set(['Social Proof', 'Proof of Humanity', 'Real Identity (KYC)', 'Asset Verification']);
const VALID_ACTIONS = new Set(['issue', 'revoke', 'profile']);

function resolveAllowedOrigin(reqOrigin, allowedList) {
  if (allowedList.includes('*')) return '*';
  if (reqOrigin && allowedList.includes(reqOrigin)) return reqOrigin;
  return allowedList[0] || '';
}

function sendJson(res, statusCode, payload, { corsOrigin = '*', extraHeaders = {} } = {}) {
  const body = statusCode === 204 ? '' : JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-VerifyID-Signature',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders,
  });
  res.end(body);
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) {
        reject(new Error('Request payload too large.'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function parseJsonRaw(raw) {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON payload.');
  }
}

function getCredentialStatus(credential, nowMs = Date.now()) {
  if (credential.revoked) return 'revoked';
  if (credential.expiresAt && new Date(credential.expiresAt).getTime() <= nowMs) return 'expired';
  return 'active';
}

function computeExpiryIso(verificationType) {
  const days = verificationType === 'Real Identity (KYC)' || verificationType === 'Proof of Humanity' ? 90 : 365;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Create the production Verify-ID HTTP server wired to Postgres/SQLite, Redis/Memory, OAuth, KYC webhooks, and Solana indexer.
 */
export async function createAppServer({
  databaseUrl = process.env.DATABASE_URL || '',
  redisUrl = process.env.REDIS_URL || '',
  sqliteFile,
  allowDemo = process.env.ALLOW_DEMO !== 'false',
  corsOrigins = (process.env.CORS_ORIGIN || '*').split(',').map((s) => s.trim()).filter(Boolean),
  kycWebhookSecret = process.env.KYC_WEBHOOK_SECRET || 'dev-kyc-webhook-secret',
  rateLimitMax = Number(process.env.RATE_LIMIT_MAX || 120),
  rateLimitWindowSeconds = Number(process.env.RATE_LIMIT_WINDOW_SECONDS || 60),
  issuerPrivateKey = process.env.ISSUER_PRIVATE_KEY || '',
  crossChainSecret = process.env.CROSS_CHAIN_ATTESTATION_SECRET || 'dev-crosschain-secret',
  indexer = createSolanaIndexer(),
  autoIndex = process.env.AUTO_INDEX !== 'false',
} = {}) {
  const dataLayer = await createDataLayer({ databaseUrl, redisUrl, sqliteFile });
  const issuer = createIssuerSigner(issuerPrivateKey);
  const startedAt = Date.now();

  if (autoIndex && indexer.programId) {
    indexer.startWebSocketSync(dataLayer);
  }

  const server = http.createServer(async (req, res) => {
    const reqOrigin = req.headers.origin || '';
    const corsOrigin = resolveAllowedOrigin(reqOrigin, corsOrigins);

    if (!corsOrigins.includes('*') && reqOrigin && !corsOrigins.includes(reqOrigin)) {
      return sendJson(res, 403, { error: 'Origin not allowed by CORS policy.' }, { corsOrigin });
    }

    if (req.method === 'OPTIONS') {
      return sendJson(res, 204, {}, { corsOrigin });
    }

    // Sliding-window rate limiting per client IP
    const clientIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').toString().split(',')[0].trim();
    const rate = await dataLayer.checkRateLimit(clientIp, rateLimitWindowSeconds);
    const rateHeaders = {
      'X-RateLimit-Limit': String(rateLimitMax),
      'X-RateLimit-Remaining': String(Math.max(0, rateLimitMax - rate.count)),
      'X-RateLimit-Reset': String(rate.resetSeconds),
    };
    if (rate.count > rateLimitMax) {
      return sendJson(
        res,
        429,
        { error: 'Rate limit exceeded. Try again shortly.' },
        { corsOrigin, extraHeaders: { ...rateHeaders, 'Retry-After': String(rate.resetSeconds) } },
      );
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const { pathname } = url;

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(
          res,
          200,
          {
            status: 'ok',
            service: 'verify-id-backend',
            network: process.env.SOLANA_CLUSTER || 'devnet',
            storageEngine: dataLayer.storageEngine,
            cacheEngine: dataLayer.cacheEngine,
            issuerPublicKey: issuer.issuerPublicKey,
            demoEnabled: allowDemo,
            uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
            timestamp: new Date().toISOString(),
          },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      if (req.method === 'GET' && pathname === '/api/issuer/public-key') {
        return sendJson(
          res,
          200,
          { issuerPublicKey: issuer.issuerPublicKey, algorithm: 'Ed25519' },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      if (req.method === 'GET' && pathname === '/api/network/stats') {
        const snapshot = await dataLayer.getStatsSnapshot();
        const now = Date.now();
        let activeCredentials = 0;
        let revokedCredentials = 0;
        let ed25519SignedCount = 0;
        let onChainConfirmedCount = 0;

        for (const c of snapshot.credentials) {
          const status = getCredentialStatus(c, now);
          if (status === 'active') activeCredentials += 1;
          if (status === 'revoked') revokedCredentials += 1;
          if (c.mode === 'wallet-signed') ed25519SignedCount += 1;
          if (c.onChainConfirmed) onChainConfirmedCount += 1;
        }

        const recentVerifications = snapshot.credentials.slice(0, 8).map((c) => ({
          did: c.did,
          type: c.type,
          claimSummary: c.claimSummary || c.type,
          mode: c.mode,
          status: getCredentialStatus(c, now),
          onChainConfirmed: c.onChainConfirmed,
          issuedAt: c.issuedAt,
          walletPreview: `${c.walletAddress.slice(0, 4)}...${c.walletAddress.slice(-4)}`,
        }));

        return sendJson(
          res,
          200,
          {
            storageEngine: dataLayer.storageEngine,
            cacheEngine: dataLayer.cacheEngine,
            totalIssued: snapshot.credentials.length,
            activeCredentials,
            revokedCredentials,
            ed25519SignedCount,
            onChainConfirmedCount,
            indexedTransactionsCount: snapshot.indexedTransactionsCount,
            lastIndexedSlot: snapshot.lastIndexedSlot,
            uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
            recentVerifications,
          },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      // Real Email / Social OTP Send
      if (req.method === 'POST' && pathname === '/api/otp/send') {
        const body = parseJsonRaw(await readRawBody(req));
        const { walletAddress, provider = 'Email', target = '' } = body;
        const cleanTarget = String(target).trim().toLowerCase();

        if (!walletAddress || !cleanTarget) {
          return sendJson(res, 400, { error: 'walletAddress and target are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        parseSolanaPublicKey(walletAddress);

        if (provider === 'Email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTarget)) {
          return sendJson(res, 400, { error: 'Enter a valid email address.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const otpId = crypto.randomUUID();
        const code = String(crypto.randomInt(100000, 1000000));
        await dataLayer.putChallenge(
          `otp:${otpId}`,
          { walletAddress, provider, target: cleanTarget, code, attempts: 0 },
          600,
        );

        const resendKey = process.env.RESEND_API_KEY || '';
        if (provider === 'Email' && resendKey) {
          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: process.env.EMAIL_FROM || 'Verify-ID <noreply@verify-id.app>',
              to: [cleanTarget],
              subject: 'Your Verify-ID Verification Code',
              text: `Your Verify-ID verification code is: ${code}\n\nThis code expires in 10 minutes. Zero PII is stored on-chain.`,
            }),
          });
          if (!emailRes.ok) {
            return sendJson(res, 502, { error: 'Email delivery provider failed.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
          return sendJson(res, 200, { sent: true, mode: 'email', otpId }, { corsOrigin, extraHeaders: rateHeaders });
        }

        if (!allowDemo) {
          return sendJson(
            res,
            501,
            { error: 'OTP delivery provider (RESEND_API_KEY) is not configured in production.' },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }

        return sendJson(
          res,
          200,
          { sent: true, mode: 'preview', otpId, previewCode: code },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      // Real Email / Social OTP Verify (returns commitment + sybil nullifier)
      if (req.method === 'POST' && pathname === '/api/otp/verify') {
        const body = parseJsonRaw(await readRawBody(req));
        const { walletAddress, otpId, code } = body;

        if (!walletAddress || !otpId || !code) {
          return sendJson(res, 400, { error: 'walletAddress, otpId, and code are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        parseSolanaPublicKey(walletAddress);

        const session = await dataLayer.takeChallenge(`otp:${otpId}`);
        if (!session || session.walletAddress !== walletAddress) {
          return sendJson(res, 404, { error: 'OTP session expired or not found.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        if (String(code).trim() !== session.code) {
          if ((session.attempts || 0) < 4) {
            await dataLayer.putChallenge(`otp:${otpId}`, { ...session, attempts: (session.attempts || 0) + 1 }, 300);
          }
          return sendJson(res, 401, { error: 'Invalid verification code.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const proofCommitment = createCommitmentHash({
          walletAddress: 'verify-id-attribute',
          verificationType: `${session.provider}:${session.target}`,
          nonce: 'commitment-v1',
        });
        const nullifier = createCommitmentHash({
          walletAddress: 'global-nullifier',
          verificationType: session.provider,
          nonce: session.target,
        });

        if (await dataLayer.hasActiveNullifier(nullifier)) {
          return sendJson(
            res,
            409,
            { error: `This ${session.provider} identity is already bound to an active Verify-ID credential.` },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }

        const issuerSignature = issuer.signAttestation({
          provider: session.provider,
          proofCommitment,
          nullifier,
          verifiedAt: new Date().toISOString(),
        });

        return sendJson(
          res,
          200,
          { verified: true, provider: session.provider, proofCommitment, nullifier, issuerSignature },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      // OAuth Start (GitHub / Discord)
      if (req.method === 'GET' && pathname.startsWith('/api/oauth/') && pathname.endsWith('/start')) {
        const provider = pathname.split('/')[3];
        const providerConfig = getProviderConfig(provider);
        if (!providerConfig) {
          return sendJson(res, 404, { error: 'Unsupported OAuth provider.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const walletAddress = url.searchParams.get('wallet') || '';
        const returnOrigin = url.searchParams.get('returnTo') || (reqOrigin || 'http://localhost:5173');
        if (walletAddress) {
          parseSolanaPublicKey(walletAddress);
        }

        const state = crypto.randomUUID();
        const redirectUri = `${url.origin}/api/oauth/${providerConfig.key}/callback`;
        await dataLayer.putOAuthState(state, {
          provider: providerConfig.key,
          walletAddress,
          returnOrigin,
        }, CHALLENGE_TTL_SECONDS);

        if (providerConfig.clientId && providerConfig.clientSecret) {
          const authUrl = buildAuthorizeUrl({ providerConfig, state, redirectUri });
          return sendJson(res, 200, { mode: 'oauth', authorizeUrl: authUrl, state }, { corsOrigin, extraHeaders: rateHeaders });
        }

        if (!allowDemo) {
          return sendJson(
            res,
            501,
            { error: `OAuth credentials for ${providerConfig.key} are not configured.` },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }

        const sandboxCallback = `${redirectUri}?code=demo-oauth-code&state=${encodeURIComponent(state)}&handle=${encodeURIComponent(url.searchParams.get('handle') || 'solana_builder')}`;
        return sendJson(res, 200, { mode: 'sandbox', authorizeUrl: sandboxCallback, state }, { corsOrigin, extraHeaders: rateHeaders });
      }

      // OAuth Callback
      if (req.method === 'GET' && pathname.startsWith('/api/oauth/') && pathname.endsWith('/callback')) {
        const provider = pathname.split('/')[3];
        const providerConfig = getProviderConfig(provider);
        if (!providerConfig) {
          return sendJson(res, 404, { error: 'Unsupported OAuth provider.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const state = url.searchParams.get('state') || '';
        const code = url.searchParams.get('code') || '';
        const session = await dataLayer.takeOAuthState(state);
        if (!session || session.provider !== providerConfig.key) {
          return sendJson(res, 400, { error: 'Invalid or expired OAuth state.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        let handle = '';
        let commitment = '';
        if (providerConfig.clientId && providerConfig.clientSecret) {
          const redirectUri = `${url.origin}/api/oauth/${providerConfig.key}/callback`;
          ({ handle, commitment } = await exchangeOAuthCode({ providerConfig, code, redirectUri }));
        } else if (allowDemo && code === 'demo-oauth-code') {
          handle = url.searchParams.get('handle') || 'solana_builder';
          commitment = crypto.createHash('sha256').update(`social:${providerConfig.key}:${handle.toLowerCase()}`).digest('hex');
        } else {
          return sendJson(res, 400, { error: 'OAuth code exchange not permitted.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const proofPayload = { provider: providerConfig.key, handle, commitment, verifiedAt: new Date().toISOString() };
        const issuerSignature = issuer.signAttestation(proofPayload);

        return sendJson(
          res,
          200,
          { verified: true, ...proofPayload, issuerPublicKey: issuer.issuerPublicKey, issuerSignature },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      // KYC Provider Webhook (HMAC-SHA256 verified)
      if (req.method === 'POST' && pathname === '/api/webhooks/kyc') {
        const rawBody = await readRawBody(req);
        const sigHeader = req.headers['x-verifyid-signature'];
        if (!verifyWebhookSignature({ rawBody, signatureHeader: sigHeader, secret: kycWebhookSecret })) {
          return sendJson(res, 401, { error: 'Invalid webhook signature.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const body = parseJsonRaw(rawBody);
        const { eventId, walletAddress, provider, status, docType = 'Passport', country = 'US', over18 = true } = body;
        if (!eventId || !walletAddress || !status) {
          return sendJson(res, 400, { error: 'eventId, walletAddress, and status are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        parseSolanaPublicKey(walletAddress);

        const record = buildKycWebhookRecord({ eventId, walletAddress, provider, status, docType, country, over18 });
        const inserted = await dataLayer.saveKycAttestation(record);
        if (!inserted) {
          return sendJson(res, 200, { duplicate: true, eventId }, { corsOrigin, extraHeaders: rateHeaders });
        }
        return sendJson(res, 201, { accepted: true, attestation: record }, { corsOrigin, extraHeaders: rateHeaders });
      }

      if (req.method === 'GET' && pathname.startsWith('/api/kyc/status/')) {
        const walletAddress = decodeURIComponent(pathname.replace('/api/kyc/status/', '')).trim();
        parseSolanaPublicKey(walletAddress);
        const attestation = await dataLayer.getLatestKycAttestation(walletAddress);
        return sendJson(
          res,
          200,
          { walletAddress, hasAttestation: Boolean(attestation), attestation },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      if (req.method === 'POST' && pathname === '/api/verify/challenge') {
        const body = parseJsonRaw(await readRawBody(req));
        const {
          walletAddress,
          verificationType = 'Social Proof',
          claimSummary = '',
          proofCommitment = '',
          nullifier = '',
          action = 'issue',
          did = '',
        } = body;

        if (!walletAddress) {
          return sendJson(res, 400, { error: 'walletAddress is required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        parseSolanaPublicKey(walletAddress);

        if (!VALID_ACTIONS.has(action)) {
          return sendJson(res, 400, { error: 'Unsupported action.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        if (action === 'issue' && !VALID_TYPES.has(verificationType)) {
          return sendJson(res, 400, { error: 'Unsupported verificationType.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        if (action === 'revoke' && !did) {
          return sendJson(res, 400, { error: 'did is required for revocation challenge.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const sanitizedSummary = String(claimSummary || verificationType).slice(0, 140);
        const sanitizedCommitment = String(proofCommitment || '').slice(0, 128);
        const sanitizedNullifier = String(nullifier || '').slice(0, 128);

        if (action === 'issue' && sanitizedNullifier) {
          const exists = await dataLayer.hasActiveNullifier(sanitizedNullifier);
          if (exists) {
            return sendJson(res, 409, { error: 'An active credential already exists for this identity nullifier.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
        }

        const challengeId = crypto.randomUUID();
        const nonce = crypto.randomBytes(16).toString('hex');
        const issuedAt = new Date().toISOString();
        const expiresAt = Date.now() + CHALLENGE_TTL_SECONDS * 1000;

        const message =
          action === 'revoke'
            ? [
                'Verify-ID Credential Revocation',
                `Wallet: ${walletAddress}`,
                `DID: ${did}`,
                `Nonce: ${nonce}`,
                `Issued At: ${issuedAt}`,
              ].join('\n')
            : action === 'profile'
              ? [
                  'Verify-ID Profile Update',
                  `Wallet: ${walletAddress}`,
                  `Summary: ${sanitizedSummary}`,
                  `Nonce: ${nonce}`,
                  `Issued At: ${issuedAt}`,
                ].join('\n')
              : [
                  'Verify-ID Authentication Challenge',
                  `Wallet: ${walletAddress}`,
                  `Type: ${verificationType}`,
                  `Claim: ${sanitizedSummary}`,
                  ...(sanitizedCommitment ? [`Commitment: ${sanitizedCommitment}`] : []),
                  `Nonce: ${nonce}`,
                  `Issued At: ${issuedAt}`,
                ].join('\n');

        await dataLayer.putChallenge(
          challengeId,
          {
            challengeId,
            action,
            walletAddress,
            verificationType,
            claimSummary: sanitizedSummary,
            proofCommitment: sanitizedCommitment,
            nullifier: sanitizedNullifier,
            did,
            nonce,
            message,
            expiresAt,
          },
          CHALLENGE_TTL_SECONDS,
        );

        return sendJson(res, 200, { challengeId, message, nonce, expiresAt }, { corsOrigin, extraHeaders: rateHeaders });
      }

      if (req.method === 'POST' && pathname === '/api/verify/submit') {
        const body = parseJsonRaw(await readRawBody(req));
        const { walletAddress, challengeId, signatureBase64, mode = 'ed25519', txSignature = null } = body;

        if (!walletAddress || !challengeId) {
          return sendJson(res, 400, { error: 'walletAddress and challengeId are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const challenge = await dataLayer.takeChallenge(challengeId);
        if (!challenge || challenge.action !== 'issue') {
          return sendJson(res, 404, { error: 'Challenge not found or expired.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        if (challenge.walletAddress !== walletAddress) {
          return sendJson(res, 403, { error: 'Wallet address does not match challenge.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        let cryptographicMatch = false;
        if (mode === 'ed25519') {
          if (!signatureBase64) {
            return sendJson(res, 400, { error: 'signatureBase64 is required for ed25519 mode.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
          cryptographicMatch = verifySolanaSignature({
            walletAddress,
            message: challenge.message,
            signatureBase64,
          });
          if (!cryptographicMatch) {
            return sendJson(res, 401, { error: 'Invalid Ed25519 wallet signature.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
        } else if (mode === 'demo') {
          if (!allowDemo) {
            return sendJson(res, 403, { error: 'Demo verification is disabled in production mode.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
        } else {
          return sendJson(res, 400, { error: 'Unsupported verification mode.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const commitment = createCommitmentHash({
          walletAddress,
          verificationType: `${challenge.verificationType}:${challenge.claimSummary}:${challenge.proofCommitment}`,
          nonce: challenge.nonce,
        });
        const nullifier =
          challenge.nullifier ||
          (challenge.proofCommitment
            ? createCommitmentHash({
                walletAddress: 'global-nullifier',
                verificationType: challenge.verificationType,
                nonce: challenge.proofCommitment,
              })
            : null);

        if (nullifier && (await dataLayer.hasActiveNullifier(nullifier))) {
          return sendJson(res, 409, { error: 'Duplicate identity claim detected for this nullifier.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const issuedAt = new Date().toISOString();
        const expiresAt = computeExpiryIso(challenge.verificationType);
        const did = `did:sol:devnet:${walletAddress.slice(0, 8)}:${commitment.slice(0, 8)}`;

        const attestationPayload = {
          did,
          walletAddress,
          type: challenge.verificationType,
          claimSummary: challenge.claimSummary,
          proofCommitment: challenge.proofCommitment || commitment,
          commitment,
          issuedAt,
          expiresAt,
        };
        const issuerSignature = issuer.signAttestation(attestationPayload);

        const credential = await dataLayer.insertCredential({
          ...attestationPayload,
          nullifier,
          mode: cryptographicMatch ? 'wallet-signed' : 'demo',
          txSignature: txSignature || `${commitment.slice(0, 6)}...${commitment.slice(-6)}`,
          onChainSlot: null,
          onChainConfirmed: false,
          issuerPublicKey: issuer.issuerPublicKey,
          issuerSignature,
          revoked: false,
          revokedAt: null,
        });

        return sendJson(
          res,
          201,
          { credential: { ...credential, status: getCredentialStatus(credential) } },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      if (req.method === 'POST' && pathname === '/api/verify/confirm-tx') {
        const body = parseJsonRaw(await readRawBody(req));
        const { did, walletAddress, txSignature } = body;
        if (!did || !walletAddress || !txSignature) {
          return sendJson(res, 400, { error: 'did, walletAddress, and txSignature are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        parseSolanaPublicKey(walletAddress);

        const check = await indexer.verifyConfirmedTransaction({ txSignature, expectedWallet: walletAddress });
        if (!check.confirmed) {
          return sendJson(res, 400, { error: check.reason || 'Transaction could not be confirmed on-chain.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const updated = await dataLayer.confirmOnChainTx({
          did,
          walletAddress,
          txSignature,
          slot: check.slot,
        });
        if (!updated) {
          return sendJson(res, 404, { error: 'Credential not found for this wallet.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        return sendJson(
          res,
          200,
          { credential: { ...updated, status: getCredentialStatus(updated) } },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      if (req.method === 'POST' && pathname === '/api/verify/revoke') {
        const body = parseJsonRaw(await readRawBody(req));
        const { walletAddress, did, challengeId, signatureBase64, mode = 'ed25519' } = body;

        if (!walletAddress || !did || !challengeId) {
          return sendJson(res, 400, { error: 'walletAddress, did, and challengeId are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const challenge = await dataLayer.takeChallenge(challengeId);
        if (!challenge || challenge.action !== 'revoke' || challenge.did !== did) {
          return sendJson(res, 404, { error: 'Revocation challenge not found or expired.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        if (challenge.walletAddress !== walletAddress) {
          return sendJson(res, 403, { error: 'Wallet address does not match challenge.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        if (mode === 'ed25519') {
          if (!signatureBase64) {
            return sendJson(res, 400, { error: 'signatureBase64 is required for ed25519 mode.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
          const ok = verifySolanaSignature({ walletAddress, message: challenge.message, signatureBase64 });
          if (!ok) {
            return sendJson(res, 401, { error: 'Invalid Ed25519 revocation signature.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
        } else if (mode === 'demo') {
          if (!allowDemo) {
            return sendJson(res, 403, { error: 'Demo revocation is disabled in production mode.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
        } else {
          return sendJson(res, 400, { error: 'Unsupported verification mode.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const updated = await dataLayer.revokeCredential({
          did,
          walletAddress,
          revokedAt: new Date().toISOString(),
        });
        if (!updated) {
          return sendJson(res, 404, { error: 'Credential not found for this wallet.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        return sendJson(
          res,
          200,
          { credential: { ...updated, status: 'revoked' } },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      if (req.method === 'POST' && pathname === '/api/indexer/sync') {
        const result = await indexer.syncProgramTransactions(dataLayer);
        return sendJson(res, 200, result, { corsOrigin, extraHeaders: rateHeaders });
      }

      if (req.method === 'POST' && pathname === '/api/crosschain/attest') {
        const body = parseJsonRaw(await readRawBody(req));
        const { solanaWallet, evmWallet, did, evmChainId = 8453 } = body;

        if (!solanaWallet || !evmWallet || !did) {
          return sendJson(
            res,
            400,
            { error: 'solanaWallet, evmWallet, and did are required.' },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }
        parseSolanaPublicKey(solanaWallet);
        if (!/^0x[a-fA-F0-9]{40}$/.test(evmWallet)) {
          return sendJson(
            res,
            400,
            { error: 'evmWallet must be a valid 0x-prefixed 20-byte EVM address.' },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }

        const found = await dataLayer.findCredentialByDid(did);
        if (!found || found.walletAddress !== solanaWallet) {
          return sendJson(
            res,
            404,
            { error: 'Credential not found for this Solana wallet.' },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }
        if (getCredentialStatus(found) !== 'active') {
          return sendJson(
            res,
            400,
            { error: 'Only active, unrevoked credentials can be bridged cross-chain.' },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }

        const attestation = buildCrossChainAttestation({
          solanaWallet,
          evmWallet,
          did,
          verificationType: found.type,
          evmChainId: Number(evmChainId) || 8453,
          secret: crossChainSecret,
        });

        return sendJson(res, 200, { attestation }, { corsOrigin, extraHeaders: rateHeaders });
      }

      if (req.method === 'POST' && pathname === '/api/crosschain/verify') {
        const body = parseJsonRaw(await readRawBody(req));
        const valid = verifyCrossChainAttestation({ attestation: body.attestation, secret: crossChainSecret });
        return sendJson(res, 200, { valid }, { corsOrigin, extraHeaders: rateHeaders });
      }

      // Firecrawl Web / Builder Ownership Verification
      if (req.method === 'POST' && pathname === '/api/verify/firecrawl') {
        const body = parseJsonRaw(await readRawBody(req));
        const { walletAddress, url, requireWalletMatch = false } = body;

        if (!walletAddress || !url) {
          return sendJson(res, 400, { error: 'walletAddress and url are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        parseSolanaPublicKey(walletAddress);

        const scrape = await verifyWebProofWithFirecrawl({
          url,
          expectedToken: requireWalletMatch ? walletAddress : '',
          allowDemo,
        });

        if (requireWalletMatch && !scrape.matchedToken) {
          return sendJson(
            res,
            400,
            { error: `Wallet address ${walletAddress.slice(0, 6)}... was not found on ${scrape.url}.`, scrape },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }

        const proofCommitment = createCommitmentHash({
          walletAddress: 'verify-id-web',
          verificationType: scrape.url,
          nonce: 'firecrawl-v1',
        });
        const nullifier = createCommitmentHash({
          walletAddress: 'global-nullifier',
          verificationType: 'firecrawl-url',
          nonce: new URL(scrape.url).hostname.toLowerCase(),
        });

        if (await dataLayer.hasActiveNullifier(nullifier)) {
          return sendJson(
            res,
            409,
            { error: 'This domain/profile is already bound to an active Verify-ID credential.' },
            { corsOrigin, extraHeaders: rateHeaders },
          );
        }

        return sendJson(
          res,
          200,
          { verified: true, ...scrape, proofCommitment, nullifier },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      // ElevenLabs Voice-Guided Liveness & Accessibility TTS
      if (req.method === 'POST' && pathname === '/api/voice/speak') {
        const body = parseJsonRaw(await readRawBody(req));
        const result = await synthesizeVoiceWithElevenLabs({ text: body.text });
        return sendJson(res, 200, result, { corsOrigin, extraHeaders: rateHeaders });
      }

      if (req.method === 'GET' && pathname.startsWith('/api/verify/did/')) {
        const did = decodeURIComponent(pathname.replace('/api/verify/did/', '')).trim();
        const found = await dataLayer.findCredentialByDid(did);
        if (!found) {
          return sendJson(res, 404, { found: false, valid: false, status: 'not_found' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        const status = getCredentialStatus(found);
        return sendJson(
          res,
          200,
          { found: true, valid: status === 'active', status, credential: { ...found, status } },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      if (req.method === 'POST' && pathname === '/api/profile/update') {
        const body = parseJsonRaw(await readRawBody(req));
        const {
          walletAddress,
          displayName = '',
          bio = '',
          primaryBadge = '',
          challengeId,
          signatureBase64,
          mode = 'ed25519',
        } = body;

        if (!walletAddress || !challengeId) {
          return sendJson(res, 400, { error: 'walletAddress and challengeId are required.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        parseSolanaPublicKey(walletAddress);

        const challenge = await dataLayer.takeChallenge(challengeId);
        if (!challenge || challenge.action !== 'profile') {
          return sendJson(res, 404, { error: 'Profile update challenge not found or expired.' }, { corsOrigin, extraHeaders: rateHeaders });
        }
        if (challenge.walletAddress !== walletAddress) {
          return sendJson(res, 403, { error: 'Wallet address does not match challenge.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        if (mode === 'ed25519') {
          if (!signatureBase64) {
            return sendJson(res, 400, { error: 'signatureBase64 is required for ed25519 mode.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
          const ok = verifySolanaSignature({ walletAddress, message: challenge.message, signatureBase64 });
          if (!ok) {
            return sendJson(res, 401, { error: 'Invalid Ed25519 profile update signature.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
        } else if (mode === 'demo') {
          if (!allowDemo) {
            return sendJson(res, 403, { error: 'Demo profile updates are disabled in production mode.' }, { corsOrigin, extraHeaders: rateHeaders });
          }
        } else {
          return sendJson(res, 400, { error: 'Unsupported verification mode.' }, { corsOrigin, extraHeaders: rateHeaders });
        }

        const profile = await dataLayer.upsertProfile({
          walletAddress,
          displayName: String(displayName).trim().slice(0, 48),
          bio: String(bio).trim().slice(0, 200),
          primaryBadge: String(primaryBadge).trim().slice(0, 40),
          updatedAt: new Date().toISOString(),
        });

        return sendJson(res, 200, { profile }, { corsOrigin, extraHeaders: rateHeaders });
      }

      if (req.method === 'GET' && pathname.startsWith('/api/verify/status/')) {
        const walletAddress = decodeURIComponent(pathname.replace('/api/verify/status/', '')).trim();
        parseSolanaPublicKey(walletAddress);
        const now = Date.now();
        const [rawCreds, profile] = await Promise.all([
          dataLayer.findCredentialsByWallet(walletAddress),
          dataLayer.getProfile(walletAddress),
        ]);
        const credentials = rawCreds.map((c) => ({ ...c, status: getCredentialStatus(c, now) }));
        const activeCount = credentials.filter((c) => c.status === 'active').length;

        return sendJson(
          res,
          200,
          { walletAddress, verified: activeCount > 0, activeCount, credentials, profile },
          { corsOrigin, extraHeaders: rateHeaders },
        );
      }

      return sendJson(res, 404, { error: 'Endpoint not found.' }, { corsOrigin, extraHeaders: rateHeaders });
    } catch (err) {
      const status = err.message?.includes('Base58') || err.message?.includes('32 bytes') || err.message?.includes('JSON') ? 400 : 500;
      return sendJson(res, status, { error: err.message || 'Internal server error.' }, { corsOrigin, extraHeaders: rateHeaders });
    }
  });

  server.on('close', () => {
    indexer.stopBackgroundSync?.();
    dataLayer.close().catch(() => {});
  });

  return server;
}
