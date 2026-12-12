# Database migrations and security

Run migrations with the direct Supabase connection:

```powershell
$env:DIRECT_URL = "<direct connection string>"
npx drizzle-kit migrate
```

`0001_backend_security.sql` creates the persistent login rate-limit table and
enables row-level security on every existing public table while removing direct
Data API access for `anon` and `authenticated`. `0002_member_tag_requests.sql`
adds curated member tags and the admin-reviewed request queue. The application
uses the server-side database owner connection, so server queries continue to
work without exposing tables through Supabase's Data API.

`0003_direct_messages.sql` adds the authenticated in-app message store. Message
rows are not exposed through the Supabase Data API; the application serves them
through authenticated, server-side routes.

`0004_member_notifications.sql` adds the per-member notification inbox for
submission reviews, department-tag reviews, and new Social posts. Notification
rows are not exposed through the Supabase Data API.

`0005_profile_cover_images.sql` adds a user-owned profile cover image URL. Cover
images use the same private signed-upload flow as profile avatars.

`0006_verified_social_auth.sql` adds email verification and OAuth account links.
Existing users are marked verified so the migration does not interrupt their
access. New email/password registrations must verify their email before signing
in.

`0007_admin_role_management.sql` adds owner-controlled admin promotion and
revocation audit records. `0008_session_audit_and_message_blocks.sql` adds
session-version revocation, an append-only application audit log, and member
message blocks. `0009_admin_promotion_codes.sql` adds short-lived emailed
confirmation codes for admin promotions. Apply all migrations before deploying
code that uses them.

Review any future public Data API requirement before adding a policy. Do not
grant broad `anon` or `authenticated` access as a shortcut.
