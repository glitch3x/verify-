import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';

export const SPL_MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

const TYPE_CODES = {
  'Social Proof': 0,
  'Proof of Humanity': 1,
  'Real Identity (KYC)': 1,
  'Asset Verification': 2,
};

const encoder = new TextEncoder();

function hexTo32Bytes(hex) {
  const clean = (hex || '').replace(/^0x/, '').padEnd(64, '0').slice(0, 64);
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

async function anchorDiscriminator(ixName) {
  const bytes = encoder.encode(`global:${ixName}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return new Uint8Array(digest).slice(0, 8);
}

/**
 * Build an Anchor `issue_credential` instruction matching `programs/verify_id/src/lib.rs`.
 */
export async function buildAnchorIssueTransaction({
  payer,
  verificationType,
  commitmentHex,
  nullifierHex,
  expiresAtUnix,
  programId,
}) {
  const programPubkey = new PublicKey(programId);
  const typeCode = TYPE_CODES[verificationType] ?? 0;
  const commitment = hexTo32Bytes(commitmentHex);
  const nullifier = hexTo32Bytes(nullifierHex || commitmentHex);

  const [configPda] = await PublicKey.findProgramAddress([encoder.encode('config')], programPubkey);
  const [credentialPda] = await PublicKey.findProgramAddress(
    [encoder.encode('verify_id'), payer.toBytes(), new Uint8Array([typeCode])],
    programPubkey,
  );
  const [nullifierPda] = await PublicKey.findProgramAddress(
    [encoder.encode('nullifier'), nullifier],
    programPubkey,
  );

  const discriminator = await anchorDiscriminator('issue_credential');
  const data = new Uint8Array(8 + 1 + 32 + 32 + 8);
  data.set(discriminator, 0);
  data[8] = typeCode;
  data.set(commitment, 9);
  data.set(nullifier, 41);
  new DataView(data.buffer).setBigInt64(73, BigInt(expiresAtUnix), true);

  const ix = new TransactionInstruction({
    programId: programPubkey,
    keys: [
      { pubkey: configPda, isSigner: false, isWritable: true },
      { pubkey: credentialPda, isSigner: false, isWritable: true },
      { pubkey: nullifierPda, isSigner: false, isWritable: true },
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data,
  });

  return new Transaction().add(ix);
}

/**
 * Build an SPL Memo v2 transaction anchoring a Verify-ID commitment hash on Solana.
 */
export function buildMemoAnchorTransaction({ payer, did, verificationType, commitment }) {
  const memoPayload = JSON.stringify({
    protocol: 'verify-id',
    did,
    type: verificationType,
    commitment: (commitment || '').slice(0, 32),
  });

  const ix = new TransactionInstruction({
    programId: SPL_MEMO_PROGRAM_ID,
    keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
    data: encoder.encode(memoPayload),
  });

  return new Transaction().add(ix);
}

/**
 * Send and confirm an on-chain Verify-ID transaction using the connected Solana wallet.
 */
export async function anchorCredentialOnChain({
  connection,
  sendTransaction,
  publicKey,
  credential,
  programId,
}) {
  if (!publicKey || typeof sendTransaction !== 'function') {
    throw new Error('Connect a Solana wallet that supports sending transactions.');
  }

  const tx = programId
    ? await buildAnchorIssueTransaction({
        payer: publicKey,
        verificationType: credential.type,
        commitmentHex: credential.commitment,
        nullifierHex: credential.nullifier || credential.commitment,
        expiresAtUnix: Math.floor(new Date(credential.expiresAt).getTime() / 1000),
        programId,
      })
    : buildMemoAnchorTransaction({
        payer: publicKey,
        did: credential.did,
        verificationType: credential.type,
        commitment: credential.commitment,
      });

  const latest = await connection.getLatestBlockhash('confirmed');
  tx.recentBlockhash = latest.blockhash;
  tx.feePayer = publicKey;

  const signature = await sendTransaction(tx, connection);
  await connection.confirmTransaction(
    {
      signature,
      blockhash: latest.blockhash,
      lastValidBlockHeight: latest.lastValidBlockHeight,
    },
    'confirmed',
  );

  return { txSignature: signature };
}
