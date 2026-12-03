ALTER TABLE public.users
  ADD COLUMN token_version integer NOT NULL DEFAULT 0;
--> statement-breakpoint

CREATE TABLE public.message_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_blocks_no_self_block_check CHECK (user_id <> blocked_user_id),
  CONSTRAINT message_blocks_user_blocked_unique UNIQUE (user_id, blocked_user_id)
);
--> statement-breakpoint

CREATE INDEX message_blocks_blocked_user_idx
  ON public.message_blocks (blocked_user_id);
--> statement-breakpoint

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE INDEX audit_logs_actor_created_idx
  ON public.audit_logs (actor_id, created_at DESC);
--> statement-breakpoint

CREATE INDEX audit_logs_target_created_idx
  ON public.audit_logs (target_type, target_id, created_at DESC);
--> statement-breakpoint

ALTER TABLE public.message_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.message_blocks, public.audit_logs FROM anon, authenticated;
