ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS member_tags text[] NOT NULL DEFAULT '{}';
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS public.member_tag_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tag text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS member_tag_requests_pending_unique_idx
  ON public.member_tag_requests (user_id, tag)
  WHERE status = 'pending';
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS member_tag_requests_status_created_idx
  ON public.member_tag_requests (status, created_at);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS member_tag_requests_user_idx
  ON public.member_tag_requests (user_id);
--> statement-breakpoint

ALTER TABLE public.member_tag_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.member_tag_requests FROM PUBLIC, anon, authenticated;
