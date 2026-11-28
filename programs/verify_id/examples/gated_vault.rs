// Example external Solana DeFi program gating deposits using Verify-ID PDAs (zero API calls).
use anchor_lang::prelude::*;
use verify_id::CredentialRecord;

declare_id!("Vault11111111111111111111111111111111111111");

#[program]
pub mod gated_vault {
    use super::*;

    pub fn verified_deposit(ctx: Context<VerifiedDeposit>, amount: u64) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(ctx.accounts.credential.is_active(now), VaultError::IdentityNotActive);
        msg!("Verified deposit accepted: {} lamports", amount);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct VerifiedDeposit<'info> {
    pub user: Signer<'info>,
    #[account(
        seeds = [b"verify_id", user.key().as_ref(), &[1u8]], // 1 = KYC Identity
        seeds::program = verify_id::ID,
        bump = credential.bump,
        constraint = credential.authority == user.key()
    )]
    pub credential: Account<'info, CredentialRecord>,
}

#[error_code]
pub enum VaultError {
    #[msg("User does not hold an active Verify-ID KYC credential.")]
    IdentityNotActive,
}
