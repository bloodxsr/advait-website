CREATE TABLE public.admin_role_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  target_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  actor_email text NOT NULL,
  target_email text NOT NULL,
  previous_role text NOT NULL CHECK (previous_role IN ('user', 'admin')),
  new_role text NOT NULL CHECK (new_role IN ('user', 'admin')),
  CHECK (previous_role <> new_role),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_role_audit_created_idx
  ON public.admin_role_audit (created_at DESC);

ALTER TABLE public.admin_role_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_role_audit FROM anon, authenticated;
