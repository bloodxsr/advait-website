# 05 Image Uploads (Supabase Storage)

Images are uploaded through the authenticated application route and written to
Supabase Storage with the server-only service role key.

## Flow
1. The browser sends the file and upload kind to `POST /api/uploads`.
2. The route verifies the signed-in user and admin-only upload kinds.
3. The server enforces a 5 MB limit, checks JPEG/PNG/WebP signatures against
   the declared MIME type, and applies a per-user upload rate limit.
4. Sharp decodes and re-encodes each image (maximum 25 megapixels), removing
   trailing payloads and metadata before storage.
5. The server creates a UUID-based key and uploads with `upsert: false`.
6. Image validators accept only public URLs from this project's `media` bucket.

## Bucket settings (set once)
- Bucket name `media`, **public** (read through the CDN).
- Set a 5 MB file-size limit and allow only `image/jpeg, image/png, image/webp`
  in the Supabase bucket settings as defense in depth.

## Keys
`avatars/{userId}/{uuid}.jpg`, `profile-covers/{userId}/{uuid}.png`,
`posts/{userId}/{uuid}.webp`, `events/{uuid}.jpg`, and `social/{userId}/{uuid}.png`.

## Rules
- The service role key stays on the server. Never put it in a `NEXT_PUBLIC_` variable.
- Never issue signed upload URLs to clients; they do not enforce the requested size or MIME type.
- Orphan files (uploaded but never saved) can be cleaned up later with a scheduled job.

Keep the bucket MIME and size restrictions enabled as defense in depth.

## Next

- [11-supabase-setup](11-supabase-setup.md): storage helper code
- [06-approval-workflow](06-approval-workflow.md): admin review

[Back to index](README.md)
