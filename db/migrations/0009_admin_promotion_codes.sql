CREATE TABLE public.admin_promotion_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_promotion_codes_actor_target_idx
  ON public.admin_promotion_codes (actor_id, target_id);
CREATE INDEX admin_promotion_codes_expiry_idx
  ON public.admin_promotion_codes (expires_at);

ALTER TABLE public.admin_promotion_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_promotion_codes FROM anon, authenticated;
