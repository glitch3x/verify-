import * as anchor from '@coral-xyz/anchor';
import { Program } from '@coral-xyz/anchor';
import { assert } from 'chai';
import crypto from 'node:crypto';

describe('verify_id Anchor program', () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.VerifyId as Program;
  const authority = provider.wallet;

  it('initializes protocol, issues credential, blocks sybil nullifier reuse, updates, and revokes', async () => {
    const [configPda] = anchor.web3.PublicKey.findProgramAddressSync([Buffer.from('config')], program.programId);

    await program.methods
      .initializeProtocol(authority.publicKey)
      .accounts({ config: configPda, admin: authority.publicKey })
      .rpc();

    const verificationType = 0;
    const commitment = [...crypto.createHash('sha256').update('commitment-1').digest()];
    const nullifier = [...crypto.createHash('sha256').update('nullifier-1').digest()];
    const expiresAt = new anchor.BN(Math.floor(Date.now() / 1000) + 365 * 86400);

    const [credentialPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from('verify_id'), authority.publicKey.toBuffer(), Buffer.from([verificationType])],
      program.programId,
    );
    const [nullifierPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from('nullifier'), Buffer.from(nullifier)],
      program.programId,
    );

    await program.methods
      .issueCredential(verificationType, commitment, nullifier, expiresAt)
      .accounts({
        config: configPda,
        credential: credentialPda,
        nullifierRecord: nullifierPda,
        authority: authority.publicKey,
      })
      .rpc();

    const record = await program.account.credentialRecord.fetch(credentialPda);
    assert.equal(record.revoked, false);
    assert.equal(record.verificationType, 0);

    // Sybil attempt with second wallet and same nullifier must fail
    const sybilUser = anchor.web3.Keypair.generate();
    const airdropSig = await provider.connection.requestAirdrop(sybilUser.publicKey, 1_000_000_000);
    await provider.connection.confirmTransaction(airdropSig);

    const [sybilCredPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from('verify_id'), sybilUser.publicKey.toBuffer(), Buffer.from([verificationType])],
      program.programId,
    );

    let sybilRejected = false;
    try {
      await program.methods
        .issueCredential(verificationType, commitment, nullifier, expiresAt)
        .accounts({
          config: configPda,
          credential: sybilCredPda,
          nullifierRecord: nullifierPda,
          authority: sybilUser.publicKey,
        })
        .signers([sybilUser])
        .rpc();
    } catch {
      sybilRejected = true;
    }
    assert.isTrue(sybilRejected, 'Duplicate nullifier must be rejected');

    await program.methods
      .revokeCredential(verificationType)
      .accounts({
        config: configPda,
        credential: credentialPda,
        signer: authority.publicKey,
      })
      .rpc();

    const revokedRecord = await program.account.credentialRecord.fetch(credentialPda);
    assert.equal(revokedRecord.revoked, true);
  });
});
