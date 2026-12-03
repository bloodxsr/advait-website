# 03 Auth and Roles

## Login flow
1. `POST /api/auth/register` creates a `user` (never an admin) with a hashed password.
2. Auth.js Credentials provider checks email and password in a Node route handler.
3. The session is a **JWT** (the Credentials provider does not support database sessions). It carries `userId` and `role`.
4. Login page toggle: **User** or **Admin**. The Admin side only accepts accounts whose role is `admin`.

## Where roles are enforced
| Layer | Check |
|---|---|
| `middleware.ts` (edge) | token exists and role matches the path: `/dashboard` needs a user, `/admin` needs an admin |
| Route Handler | re-check the role, then ownership (for example, only the author edits a post) |
| Service | never trusts the UI; receives `userId` and `role` as arguments |

Middleware only verifies the token. It does not hash passwords or query the database.

## Creating the first admin
Do not expose admin signup. Set `ADMIN_OWNER_EMAIL` to the verified email of an existing admin account. This is the only account allowed to promote verified members or revoke admin access from the Admin Dashboard. The owner cannot change its own role, and every role change is recorded in `admin_role_audit`.

The seed script can create the initial admin using `ADMIN_OWNER_EMAIL` and `INITIAL_ADMIN_PASSWORD`; the password is required only when that account does not already exist. Keep both values in the local/deployment secret store, never in source control. Apply migration `0007_admin_role_management.sql` before deploying the access controls. If the configured owner account needs to change, update `ADMIN_OWNER_EMAIL` through deployment settings to another existing, verified admin account.

## Security checklist
- Hash passwords with argon2 or bcrypt.
- Rate-limit login (for example 5 attempts per minute per IP and email).
- Secure, httpOnly cookies; set `AUTH_SECRET`.
- Return the same error for "wrong email" and "wrong password".
- Log admin actions (who approved what).

## Next

- [04-api-routes](04-api-routes.md): endpoints
- [06-approval-workflow](06-approval-workflow.md): the admin side

[Back to index](README.md)
