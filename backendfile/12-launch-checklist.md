# 12 Launch Checklist

## Security
- [ ] [supabase-extras.sql](supabase-extras.sql) applied; the anon key cannot read or write any table.
- [ ] Service role key is only in server environment variables.
- [ ] `ADMIN_OWNER_EMAIL` identifies the verified admin allowed to promote/revoke roles.
- [ ] Only verified member accounts can be promoted to admin.
- [ ] Migration `0007_admin_role_management.sql` is applied and admin role changes are audited.
- [ ] Migration `0008_session_audit_and_message_blocks.sql` is applied.
- [ ] Passwords use at least 12 characters; login, registration, verification email, uploads, and messages are rate-limited.
- [ ] Every Route Handler checks role and ownership.
- [ ] Public project/post APIs return approved content only, with no member email fields.
- [ ] Mutating API requests enforce same-origin checks; security headers are verified.
- [ ] Admin approvals, points, tag reviews, role changes, and publishing changes are logged.
- [ ] Rendered markdown is sanitized.
- [ ] Image URLs use the project's media bucket; bucket MIME and size restrictions are set.
- [ ] `AUTH_SECRET` is at least 32 random bytes; database connections require TLS.
- [ ] `npm audit --omit=dev` is clean and dependencies are pinned.

## Functionality (test each as visitor, user and admin)
- [ ] Join, log in (user and admin), log out.
- [ ] Edit profile, add and remove sections, upload an avatar.
- [ ] Publish a post with a cover image; filter by subtopic.
- [ ] Recommend a resource; admin approves; it appears; points are awarded once.
- [ ] Reject a resource; the member sees the note.
- [ ] Create an event with a picture; it shows on Events and the landing page.
- [ ] Leaderboard search by tech and year.

## Performance
- [ ] Vercel and Supabase in the same region.
- [ ] `DATABASE_URL` uses the transaction pooler.
- [ ] Public pages cached; writes revalidate the right tags.
- [ ] Busiest queries checked with `EXPLAIN ANALYZE`.

## Operations
- [ ] Backups confirmed on your plan, one restore tested.
- [ ] Project will not pause from inactivity (check plan).
- [ ] Custom domain and HTTPS working.
- [ ] A second person has access to Vercel and Supabase.

## Next

- [10-build-order](10-build-order.md): what was built, in order

[Back to index](README.md)
