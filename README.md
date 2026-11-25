# Totato

Turn a song, voice message or memory into a QR gift. Creators upload a
recording, add a cover, a description and a personal letter, and get a
permanent QR code. Anyone who scans it hears the recording on a simple
listening page, with no app and no account.

**Stack:** Next.js (App Router, TypeScript, Tailwind CSS) · Supabase
(Postgres, Auth, Storage) · Vercel.

- [SECURITY.md](SECURITY.md): security model and required Supabase settings
- [DEPLOYMENT.md](DEPLOYMENT.md): going live, costs, and what printed QR codes depend on

## Local setup

1. Install Node.js 22 or newer, then:
   ```bash
   npm install
   cp .env.example .env.local
   ```
2. Fill in `.env.local` with your **dev** Supabase project's URL and keys.
   Never commit this file.
3. Apply the database migrations to the dev project:
   ```bash
   npx supabase link --project-ref <dev-project-ref>
   npm run db:push
   ```
4. Start the app at http://localhost:3000:
   ```bash
   npm run dev
   ```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run dev:phone` | Dev server whose QR codes use this Mac's Wi-Fi address (phone on the same Wi-Fi) |
| `npm run dev:tunnel` | Dev server behind a temporary Cloudflare tunnel, so QR codes work from any network (needs `brew install cloudflared`) |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | TypeScript, including route types |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (no network) |
| `npm run test:integration` | Tests against the dev Supabase project: permissions, uploads, storage, public pages |
| `npm run db:push` | Apply new migrations to the linked Supabase project |

QR codes made in dev modes point at temporary addresses and are labelled
"don't print". Only the production site makes printable codes.

## How it's organised

```
src/app/                 pages and API routes
  (auth)/                login, register, password reset
  (creator)/             dashboard, upload, edit, settings (signed in)
  listen/[publicId]/     public listening page (what a QR code opens)
  api/                   QR download, fresh audio links, scheduled cleanup
src/lib/                 server logic: auth, recordings, QR, env checks
src/components/          UI
supabase/migrations/     database tables, permissions and storage rules
tests/unit, tests/integration
```

## Key rules

- A QR code only ever contains `<site>/listen/<public_id>`. Editing a
  recording never changes it, and deleting a recording disables it.
- Audio and covers live in private storage, and listeners get short-lived
  signed links.
- The secret Supabase key is used only in server code (`import "server-only"`).
