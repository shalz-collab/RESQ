-- Drop the unique constraint on phone alone
ALTER TABLE public.verified_users DROP CONSTRAINT IF EXISTS verified_users_phone_key;

-- Add a composite unique constraint on phone + role
ALTER TABLE public.verified_users ADD CONSTRAINT verified_users_phone_role_key UNIQUE (phone, role);