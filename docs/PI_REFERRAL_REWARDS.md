# Pi Mainnet Referral Rewards

## Campaign terms

- Five distinct Pi UIDs not already present in the app's pre-launch account records that complete verified Foresight Paths sign-in through a referral link qualify one inviter for 30 days of Premium access.
- Every additional group of five qualified UIDs grants a further 30 days.
- The referring identity and referred identity are verified against the Pi Platform API from an encrypted, HttpOnly application session. Client-supplied UIDs are never accepted.
- A referred UID can be attributed once only. Self-referrals are rejected. The first stored referral attribution is final.
- Pi UIDs already present in the known wallet, payment, entitlement, agent, marketplace, creator-rights, Hermes, or PFO ledgers at migration time are seeded as existing program profiles and cannot qualify as new invitees. A prior sign-in that left no persistent account record cannot be independently identified by this campaign.
- The reward is an application subscription entitlement only. It is not Pi, PFO, a token, a wallet balance, a transfer, a cash payout, or a Mainnet transaction.

## Implementation

- Migration: `supabase/migrations/20261207224000_pi_referral_rewards.sql`
- Private ledgers: `pi_referral_profiles`, `pi_referrals`, `pi_referral_rewards`
- Service-role-only RPCs: `register_pi_referral_user`, `get_pi_referral_dashboard`, and `award_pi_referral_milestones`
- App endpoints: `GET/POST /api/pi/referrals`
- User portal: `/portals/referral-rewards`
- Link format: `https://foresight-paths-mainnet.vercel.app/?ref=CODE`

## Abuse controls and limits

- Each verified Pi UID can be referred only once.
- The inviter cannot refer their own Pi UID.
- The invitee must not already have an enrolled referral profile.
- Existing known identities are seeded before the campaign starts.
- All writes and subscription extensions occur atomically in PostgreSQL; duplicate callbacks cannot grant the same milestone twice.
- This identity-based control establishes unique Pi UIDs, not proof of one human per UID. Additional manual review may be required for suspicious patterns.

## Deployment checks

- Keep the existing Pi U2A payment path unchanged.
- Never credit PFO or transfer Pi for referral awards.
- The existing Premium entitlement reader accepts the new `referral` source and reports paid-plus-referral extensions as `combined_paid_and_referral`.
- Test sign-in, invite attribution, 4/5 and 5/5 progress, duplicate UID replay, self-referral, existing-user rejection, concurrent fifth referrals, and expiry extension before describing the campaign as production-active.
