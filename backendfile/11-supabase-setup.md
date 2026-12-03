# 11 Supabase Setup

## 1. Create the project
- Pick the **region closest to your Vercel region** (this matters most for speed).
- Set a strong database password and store it in a password manager.

## 2. Connection strings
In the dashboard, open **Connect** and copy:
- the **transaction pooler** string (port 6543) into `DATABASE_URL`;
- the **direct** (or session pooler) string (port 5432) into `DIRECT_URL`, used only for migrations.

## 3. Lock down the public API (important)
Supabase exposes tables over a public REST API using the anon key. Tables created through migrations are **not** protected by default. Run [supabase-extras.sql](supabase-extras.sql) in the SQL editor: it turns on row level security for every table and removes access for the `anon` and `authenticated` roles. Your server connects as the database owner through `DATABASE_URL`, so it is unaffected. You can also turn off the Data API in project settings, since this app does not use it.

## 4. Create the storage bucket
- Name `media`, public, 5 MB limit, allowed types `image/jpeg, image/png, image/webp`.

## 5. Keys
- `SUPABASE_SERVICE_ROLE_KEY` (a secret key on newer projects): server only.
- `NEXT_PUBLIC_SUPABASE_URL`: used by CSP and validation to restrict image URLs.

## 6. Code

Use the validated server upload in `app/api/uploads/route.ts`. The route checks
the file bytes and stores the object via `lib/storage.ts`; do not reintroduce
client-supplied signed upload URLs.

## 7. Seed
Run [seed.sql](seed.sql) for the five divisions. The application seed script
requires `ADMIN_OWNER_EMAIL` and an `INITIAL_ADMIN_PASSWORD` provided only to
the seed process. Do not expose admin signup.

These snippets are sketches. Check the current Supabase, Drizzle and Next.js docs for exact option names in your versions.

## Next

- [12-launch-checklist](12-launch-checklist.md): final checks
- [09-deployment](09-deployment.md): Vercel and environment variables

[Back to index](README.md)
