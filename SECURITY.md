# Security model

How Totato protects creators' recordings and listeners' privacy, and the
Supabase dashboard settings that must stay in place. Last reviewed in the
Phase 10 security review.

## Who can do what

| Action | Who | Enforced by |
|---|---|---|
| Read a recording's details | Its owner | Row Level Security (`recordings`) |
| Edit title / description / letter | Its owner | RLS + column-level grants |
| Change files, status, owner, `public_id`, `storage_key` | Server only | No column grants for users; admin key on the server |
| Create a recording | Server only, after checks | No INSERT grant for users |
| Upload a file | Server-issued one-time upload link for one exact path | No storage INSERT/UPDATE policies |
| Read a file directly | Owner of the recording whose `storage_key` is the file's folder | Storage policy joining `recordings` |
| Delete a file | Server only (after ownership checks) | No storage DELETE policy |
| Listen to a recording | Anyone with its `public_id` link | Server looks up one **published** row; short-lived signed links |
| Anonymous database / storage access | Nobody | No grants or policies for `anon` |

## What a listener can learn

The listening page shows the title, description, letter, cover and audio,
and nothing else. The signed file links it uses contain only:

```
<bucket>/<storage_key>/<random>.<ext>?token=…
```

`storage_key` is 128 random bits per recording and used for nothing else, so
two gift links can't be tied to the same account, and no internal ids leave the
server. The database rejects any other path layout.

Listening pages send `noindex`, `no-referrer` and `no-store`.

## Defences in depth

- **Uploads:** a whitelist of file extensions, the real bytes checked against MP3/WAV/M4A/JPEG/PNG/WebP signatures, size limits in both the app and the storage buckets, and rate limits:
  - 10 new recordings an hour and 100 in total.
  - 10 files in each recording's folder at once.
- **Unfinished uploads:** uploads must be finished within 24 hours. Pending drafts and unused files are removed by `/api/cron/cleanup` (files older than 48 hours).
- **Headers:** the Content Security Policy only allows scripts from this site and connections to this site and Supabase, and blocks framing. Also `nosniff`, `X-Frame-Options: DENY`, a Permissions-Policy, and HSTS in production.
- **Auth:**
  - Neutral responses, so the app never reveals whether an email has an account.
  - Redirects only to paths on this site.
  - The proxy refreshes sessions, and every page and action checks the user again on the server.
- **Secrets:** the secret key and `CRON_SECRET` are server-only (`import "server-only"`). The build checks that neither ever reaches browser code.
- **QR codes:** production refuses localhost, http, `*.vercel.app`, Supabase and tunnel addresses.

## Supabase dashboard settings (not in migrations, check them)

Authentication:
- **Email → Confirm email**: on.
- **Passwords → Minimum length**: 8.
- **Passwords → Leaked password protection**: on (Pro plan only; skip on Free).
- **Email templates** use `token_hash` links, so they work on any device:
  - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`
  - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
- **URL configuration → Site URL / Redirect URLs**: the permanent domain only
  in production.

Project:
- **Data API → auto-grant API access to new tables**: off (our migrations
  grant exactly what's needed).
- The secret key is never shared; rotate it if it's ever exposed.

## Known, accepted limitations

- Anyone who has a QR code or link can listen. Links are unguessable
  (128-bit), not password-protected.
- A signed audio link copied out of the page keeps working until it
  expires (up to 6 hours) or the recording is deleted, whichever comes first.
- Next.js needs `'unsafe-inline'` scripts unless every page uses nonces.
  React escapes all user text, and the CSP still blocks outside scripts.

## Reporting a problem

Email the project owner rather than opening a public issue.
