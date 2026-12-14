-- Add the missing referencing-side index for the referral-code foreign key.
-- The index is additive and does not alter referral or entitlement records.

create index if not exists pi_referrals_referral_code_idx
  on public.pi_referrals (referral_code);
