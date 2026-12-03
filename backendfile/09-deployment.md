# 09 Deployment (Vercel + Supabase)

## Environment variables
See [`.env.example`](../.env.example). Set the values in Vercel project settings and in `.env.local`. Never commit real values.

| Variable | Used for |
|---|---|
| `DATABASE_URL` | app queries: Supabase **transaction pooler** string (port 6543) |
| `DIRECT_URL` | migrations: direct or session pooler string (port 5432) |
| `AUTH_SECRET`, `AUTH_URL` | JWT signing (32+ random bytes) and canonical application origin |
| `ADMIN_OWNER_EMAIL` | Verified admin account allowed to manage admin roles |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | server-only validated media uploads |
| `NEXT_PUBLIC_SUPABASE_URL` | browser-safe Supabase project URL for CSP and image validation |

Copy the exact connection strings from the Supabase dashboard (Connect button), since hosts and ports differ by project.

## Steps
1. Push the repo to GitHub and import it into Vercel.
2. Set the Vercel function region to match the Supabase region.
3. Add the environment variables.
4. Apply all SQL migrations, including `0008_session_audit_and_message_blocks.sql`, before deploying.
5. Configure `ADMIN_OWNER_EMAIL`; if the seed script must create this initial account, also provide `INITIAL_ADMIN_PASSWORD` temporarily to the seed process.
6. Run [supabase-extras.sql](supabase-extras.sql) (security) and [seed.sql](seed.sql) (divisions); then run the application seed script if needed.
7. Add the Supabase host to `images.remotePatterns` in `next.config`.
8. Add the custom domain and HTTPS.
9. Set the Supabase `media` bucket limit to 5 MB and allow only `image/jpeg`,
   `image/png`, and `image/webp`. Confirm the platform overwrites `x-real-ip`
   before relying on IP-based rate limits.

## Safety
- Check your Supabase plan for automated backups and point-in-time recovery, and test a restore once.
- Free projects can pause after a period of inactivity, which makes the first request slow. Check current plan terms and upgrade before the club depends on the site.
- Keep a staging Supabase project (or branch, if your plan has it) for testing migrations.

## Next

- [12-launch-checklist](12-launch-checklist.md): final checks before going live
- [10-build-order](10-build-order.md): order of work

[Back to index](README.md)
