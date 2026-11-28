import crypto from 'node:crypto';

/**
 * Verify an HMAC-SHA256 webhook signature against the raw request payload.
 */
export function verifyWebhookSignature({ rawBody, signatureHeader, secret }) {
  if (!secret || !signatureHeader || typeof signatureHeader !== 'string') {
    return false;
  }
  const normalized = signatureHeader.replace(/^sha256=/i, '').trim();
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const a = Buffer.from(normalized, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Hash KYC webhook fields into a commitment without keeping raw document numbers.
 */
export function buildKycWebhookRecord({ eventId, walletAddress, provider = 'kyc-webhook', status, docType, country, over18 }) {
  const commitment = crypto
    .createHash('sha256')
    .update(`kyc:${provider}:${walletAddress}:${docType}:${country}:${eventId}`)
    .digest('hex');

  return {
    eventId,
    walletAddress,
    provider,
    status,
    docType,
    country: String(country || 'US').toUpperCase(),
    over18: Boolean(over18),
    commitment,
    receivedAt: new Date().toISOString(),
  };
}
