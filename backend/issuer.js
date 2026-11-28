import crypto from 'node:crypto';

/**
 * Create an Ed25519 issuer signer from ISSUER_PRIVATE_KEY (PEM/base64) or generate a fresh dev keypair.
 */
export function createIssuerSigner(privateKeyPem = process.env.ISSUER_PRIVATE_KEY || '') {
  let privateKey;
  let publicKey;

  if (privateKeyPem) {
    privateKey = crypto.createPrivateKey(privateKeyPem.replace(/\\n/g, '\n'));
    publicKey = crypto.createPublicKey(privateKey);
  } else {
    ({ privateKey, publicKey } = crypto.generateKeyPairSync('ed25519'));
  }

  const spkiDer = publicKey.export({ format: 'der', type: 'spki' });
  const rawPubkey = spkiDer.subarray(spkiDer.length - 32);
  const issuerPublicKey = rawPubkey.toString('base64');

  return {
    issuerPublicKey,
    signAttestation(payload) {
      const canonical = JSON.stringify(payload);
      const sig = crypto.sign(null, Buffer.from(canonical, 'utf8'), privateKey);
      return sig.toString('base64');
    },
    verifyAttestation(payload, signatureBase64) {
      const canonical = JSON.stringify(payload);
      return crypto.verify(
        null,
        Buffer.from(canonical, 'utf8'),
        publicKey,
        Buffer.from(signatureBase64, 'base64'),
      );
    },
  };
}
