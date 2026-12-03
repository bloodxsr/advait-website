ALTER TABLE public.users
  ALTER COLUMN password_hash DROP NOT NULL,
  ADD COLUMN email_verified_at timestamptz;

UPDATE public.users
SET email_verified_at = now()
WHERE email_verified_at IS NULL;

CREATE TABLE public.oauth_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_account_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX oauth_accounts_provider_account_unique_idx
  ON public.oauth_accounts (provider, provider_account_id);
CREATE INDEX oauth_accounts_user_idx ON public.oauth_accounts (user_id);

CREATE TABLE public.email_verification_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  provider text,
  provider_account_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX email_verification_tokens_user_idx ON public.email_verification_tokens (user_id);
CREATE INDEX email_verification_tokens_expiry_idx ON public.email_verification_tokens (expires_at);

ALTER TABLE public.oauth_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_verification_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.oauth_accounts FROM anon, authenticated;
REVOKE ALL ON TABLE public.email_verification_tokens FROM anon, authenticated;
