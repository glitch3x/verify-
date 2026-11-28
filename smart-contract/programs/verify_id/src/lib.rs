use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::associated_token::{self, AssociatedToken};
use anchor_spl::token_2022::{self, spl_token_2022, MintTo, Token2022};
use anchor_spl::token_2022::spl_token_2022::extension::ExtensionType;
use anchor_spl::token_2022::spl_token_2022::state::Mint as SplMint;

declare_id!("8Fu5G9CZg327MuGpBeMtfXT9dvtzrjSVZ8KfhKgp99U1");

#[program]
pub mod verify_id {
    use super::*;

    /// Initialize global Verify-ID protocol configuration PDA.
    pub fn initialize_protocol(ctx: Context<InitializeProtocol>, issuer_authority: Pubkey) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.issuer_authority = issuer_authority;
        config.total_issued = 0;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// Issue a non-transferable Soulbound credential PDA and lock a unique nullifier PDA against sybil reuse.
    pub fn issue_credential(
        ctx: Context<IssueCredential>,
        verification_type: u8,
        commitment: [u8; 32],
        nullifier: [u8; 32],
        expires_at: i64,
    ) -> Result<()> {
        require!(verification_type <= 2, VerifyIdError::InvalidVerificationType);
        let clock = Clock::get()?;
        require!(expires_at > clock.unix_timestamp, VerifyIdError::InvalidExpiryTimestamp);

        let config = &mut ctx.accounts.config;
        config.total_issued = config
            .total_issued
            .checked_add(1)
            .ok_or(VerifyIdError::MathOverflow)?;

        let credential = &mut ctx.accounts.credential;
        credential.authority = ctx.accounts.authority.key();
        credential.issuer = config.issuer_authority;
        credential.verification_type = verification_type;
        credential.commitment = commitment;
        credential.nullifier = nullifier;
        credential.issued_at = clock.unix_timestamp;
        credential.expires_at = expires_at;
        credential.revoked = false;
        credential.revoked_at = 0;
        credential.bump = ctx.bumps.credential;

        let nullifier_record = &mut ctx.accounts.nullifier_record;
        nullifier_record.nullifier = nullifier;
        nullifier_record.authority = ctx.accounts.authority.key();
        nullifier_record.issued_at = clock.unix_timestamp;
        nullifier_record.bump = ctx.bumps.nullifier_record;

        emit!(CredentialIssued {
            authority: credential.authority,
            verification_type,
            commitment,
            nullifier,
            issued_at: credential.issued_at,
            expires_at,
        });

        Ok(())
    }

    /// Renew or update commitment and expiry for an active credential owned by the authority.
    pub fn update_credential(
        ctx: Context<UpdateCredential>,
        _verification_type: u8,
        commitment: [u8; 32],
        expires_at: i64,
    ) -> Result<()> {
        let credential = &mut ctx.accounts.credential;
        require!(!credential.revoked, VerifyIdError::AlreadyRevoked);
        let clock = Clock::get()?;
        require!(expires_at > clock.unix_timestamp, VerifyIdError::InvalidExpiryTimestamp);

        credential.commitment = commitment;
        credential.expires_at = expires_at;

        emit!(CredentialUpdated {
            authority: credential.authority,
            verification_type: credential.verification_type,
            commitment,
            expires_at,
        });

        Ok(())
    }

    /// Permanently revoke a credential PDA. Callable by the owning wallet or protocol issuer.
    pub fn revoke_credential(ctx: Context<RevokeCredential>, _verification_type: u8) -> Result<()> {
        let credential = &mut ctx.accounts.credential;
        require!(!credential.revoked, VerifyIdError::AlreadyRevoked);

        let signer_key = ctx.accounts.signer.key();
        require!(
            signer_key == credential.authority || signer_key == ctx.accounts.config.issuer_authority,
            VerifyIdError::UnauthorizedRevocation
        );

        let clock = Clock::get()?;
        credential.revoked = true;
        credential.revoked_at = clock.unix_timestamp;

        emit!(CredentialRevoked {
            authority: credential.authority,
            verification_type: credential.verification_type,
            revoked_at: credential.revoked_at,
        });

        Ok(())
    }

    /// Permissionless CPI verification instruction for external Solana DeFi/dApp programs.
    pub fn assert_verified(ctx: Context<AssertVerified>, _verification_type: u8) -> Result<()> {
        let clock = Clock::get()?;
        let credential = &ctx.accounts.credential;
        require!(!credential.revoked, VerifyIdError::AlreadyRevoked);
        require!(credential.expires_at > clock.unix_timestamp, VerifyIdError::CredentialExpired);
        Ok(())
    }

    /// Mint a non-transferable SPL Token-2022 Soulbound Token (SBT) badge for an active credential.
    /// Appears as a non-transferable collectible pass in Phantom, Solflare, and Backpack.
    pub fn issue_sbt(ctx: Context<IssueSbt>, verification_type: u8) -> Result<()> {
        let clock = Clock::get()?;
        let credential = &ctx.accounts.credential;
        require!(!credential.revoked, VerifyIdError::AlreadyRevoked);
        require!(credential.expires_at > clock.unix_timestamp, VerifyIdError::CredentialExpired);

        let mint_space = ExtensionType::try_calculate_account_len::<SplMint>(&[
            ExtensionType::NonTransferable,
        ])
        .map_err(|_| error!(VerifyIdError::MathOverflow))?;
        let lamports = Rent::get()?.minimum_balance(mint_space);

        let authority_key = ctx.accounts.authority.key();
        let mint_seeds: &[&[u8]] = &[
            b"sbt_mint",
            authority_key.as_ref(),
            &[verification_type],
            &[ctx.bumps.sbt_mint],
        ];

        // 1. Create the Token-2022 Mint PDA with space for NonTransferable extension
        system_program::create_account(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.to_account_info(),
                system_program::CreateAccount {
                    from: ctx.accounts.authority.to_account_info(),
                    to: ctx.accounts.sbt_mint.to_account_info(),
                },
                &[mint_seeds],
            ),
            lamports,
            mint_space as u64,
            &ctx.accounts.token_program.key(),
        )?;

        // 2. Initialize NonTransferable extension before initializing the mint
        let init_nt_ix = spl_token_2022::instruction::initialize_non_transferable_mint(
            &ctx.accounts.token_program.key(),
            &ctx.accounts.sbt_mint.key(),
        )?;
        anchor_lang::solana_program::program::invoke(
            &init_nt_ix,
            &[ctx.accounts.sbt_mint.to_account_info()],
        )?;

        // 3. Initialize Mint (0 decimals, config PDA as mint authority)
        token_2022::initialize_mint2(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                token_2022::InitializeMint2 {
                    mint: ctx.accounts.sbt_mint.to_account_info(),
                },
            ),
            0,
            &ctx.accounts.config.key(),
            Some(&ctx.accounts.config.key()),
        )?;

        // 4. Create the user's Token-2022 Associated Token Account (ATA)
        associated_token::create(CpiContext::new(
            ctx.accounts.associated_token_program.to_account_info(),
            associated_token::Create {
                payer: ctx.accounts.authority.to_account_info(),
                associated_token: ctx.accounts.sbt_token_account.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
                mint: ctx.accounts.sbt_mint.to_account_info(),
                system_program: ctx.accounts.system_program.to_account_info(),
                token_program: ctx.accounts.token_program.to_account_info(),
            },
        ))?;

        // 5. Mint 1 non-transferable Soulbound Token to the user's ATA
        let config_seeds: &[&[u8]] = &[b"config", &[ctx.accounts.config.bump]];
        token_2022::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                MintTo {
                    mint: ctx.accounts.sbt_mint.to_account_info(),
                    to: ctx.accounts.sbt_token_account.to_account_info(),
                    authority: ctx.accounts.config.to_account_info(),
                },
                &[config_seeds],
            ),
            1,
        )?;

        emit!(SbtMinted {
            authority: ctx.accounts.authority.key(),
            sbt_mint: ctx.accounts.sbt_mint.key(),
            sbt_token_account: ctx.accounts.sbt_token_account.key(),
            verification_type,
        });

        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeProtocol<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + ProtocolConfig::INIT_SPACE,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, ProtocolConfig>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(verification_type: u8, _commitment: [u8; 32], nullifier: [u8; 32])]
pub struct IssueCredential<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(
        init,
        payer = authority,
        space = 8 + CredentialRecord::INIT_SPACE,
        seeds = [b"verify_id", authority.key().as_ref(), &[verification_type]],
        bump
    )]
    pub credential: Account<'info, CredentialRecord>,
    #[account(
        init,
        payer = authority,
        space = 8 + NullifierRecord::INIT_SPACE,
        seeds = [b"nullifier", &nullifier],
        bump
    )]
    pub nullifier_record: Account<'info, NullifierRecord>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(verification_type: u8)]
pub struct UpdateCredential<'info> {
    #[account(
        mut,
        seeds = [b"verify_id", authority.key().as_ref(), &[verification_type]],
        bump = credential.bump,
        has_one = authority
    )]
    pub credential: Account<'info, CredentialRecord>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(verification_type: u8)]
pub struct RevokeCredential<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(
        mut,
        seeds = [b"verify_id", credential.authority.as_ref(), &[verification_type]],
        bump = credential.bump
    )]
    pub credential: Account<'info, CredentialRecord>,
    pub signer: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(verification_type: u8)]
pub struct AssertVerified<'info> {
    #[account(
        seeds = [b"verify_id", authority.key().as_ref(), &[verification_type]],
        bump = credential.bump,
        has_one = authority
    )]
    pub credential: Account<'info, CredentialRecord>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(verification_type: u8)]
pub struct IssueSbt<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(
        seeds = [b"verify_id", authority.key().as_ref(), &[verification_type]],
        bump = credential.bump,
        has_one = authority
    )]
    pub credential: Account<'info, CredentialRecord>,
    /// CHECK: Initialized manually with Token-2022 NonTransferable extension space.
    #[account(
        mut,
        seeds = [b"sbt_mint", authority.key().as_ref(), &[verification_type]],
        bump
    )]
    pub sbt_mint: UncheckedAccount<'info>,
    /// CHECK: Created via Associated Token Program for Token-2022.
    #[account(mut)]
    pub sbt_token_account: UncheckedAccount<'info>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub token_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct ProtocolConfig {
    pub admin: Pubkey,
    pub issuer_authority: Pubkey,
    pub total_issued: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct CredentialRecord {
    pub authority: Pubkey,
    pub issuer: Pubkey,
    pub verification_type: u8,
    pub commitment: [u8; 32],
    pub nullifier: [u8; 32],
    pub issued_at: i64,
    pub expires_at: i64,
    pub revoked: bool,
    pub revoked_at: i64,
    pub bump: u8,
}

impl CredentialRecord {
    /// Helper for external Anchor programs deserializing CredentialRecord directly.
    pub fn is_active(&self, unix_timestamp: i64) -> bool {
        !self.revoked && self.expires_at > unix_timestamp
    }
}

#[account]
#[derive(InitSpace)]
pub struct NullifierRecord {
    pub nullifier: [u8; 32],
    pub authority: Pubkey,
    pub issued_at: i64,
    pub bump: u8,
}

#[event]
pub struct CredentialIssued {
    pub authority: Pubkey,
    pub verification_type: u8,
    pub commitment: [u8; 32],
    pub nullifier: [u8; 32],
    pub issued_at: i64,
    pub expires_at: i64,
}

#[event]
pub struct CredentialUpdated {
    pub authority: Pubkey,
    pub verification_type: u8,
    pub commitment: [u8; 32],
    pub expires_at: i64,
}

#[event]
pub struct CredentialRevoked {
    pub authority: Pubkey,
    pub verification_type: u8,
    pub revoked_at: i64,
}

#[event]
pub struct SbtMinted {
    pub authority: Pubkey,
    pub sbt_mint: Pubkey,
    pub sbt_token_account: Pubkey,
    pub verification_type: u8,
}

#[error_code]
pub enum VerifyIdError {
    #[msg("Verification type must be 0 (Social), 1 (Proof of Humanity / KYC), or 2 (Asset).")]
    InvalidVerificationType,
    #[msg("Credential expiry timestamp must be in the future.")]
    InvalidExpiryTimestamp,
    #[msg("Credential has already been revoked.")]
    AlreadyRevoked,
    #[msg("Credential has expired and must be renewed.")]
    CredentialExpired,
    #[msg("Only the credential authority or protocol issuer may revoke.")]
    UnauthorizedRevocation,
    #[msg("Arithmetic overflow.")]
    MathOverflow,
}
