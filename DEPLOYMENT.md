# Deploying Totato

Taking Totato live on your own domain. Steps marked **(you)** happen in a
dashboard or need a payment; the rest are commands in this repo.

Prices and limits below were checked in November 2026. Always confirm on the
providers' pricing pages before paying.

---

## 1. What printed QR codes depend on

A printed code contains only `https://<your-domain>/listen/<id>`. It keeps
working as long as **all three** of these stay up:

| Piece | What breaks it | How to protect it |
|---|---|---|
| **Your domain** | Letting the registration lapse. Someone else can buy it, and every printed code then points at their site. | Turn on **auto-renew** and **registrar lock**, keep the payment card current, and consider paying several years ahead. |
| **Supabase** (database + audio files) | The **free plan pauses a project after about a week of low activity**. Every code stops working until someone presses "Resume". After 90 days paused it can no longer be resumed from the dashboard (backups can still be downloaded). | Use the **Pro plan** once real codes are printed. Paid projects are never paused for inactivity. |
| **Vercel** (the website) | The Hobby plan is for **non-commercial use only**, so if you sell Totato gifts you must move to Pro. | Stay on Hobby while it's personal or non-commercial. Upgrade before charging money. |

Never change the domain after codes are printed. Codes also never contain
Vercel or Supabase addresses (the app refuses to build or generate them),
so you can move hosting later without reprinting.

## 2. Costs

| Service | Free tier | When you'd pay |
|---|---|---|
| Domain (any registrar) | — | About $10–20 per year for a `.com`; some endings cost more |
| Supabase | 2 projects, 500 MB database, 1 GB files, 5 GB transfer a month; **pauses when inactive** | Pro: $25 a month per organization. Includes 8 GB database, 100 GB files and 250 GB transfer, then pay as you go. |
| Vercel | Hobby: free, non-commercial, cron jobs once a day | Pro: about $20 a month per member, needed for commercial use |
| Resend (email) | 3,000 emails a month, 100 a day | Pro: $20 a month for 50,000 emails |

**Rough capacity on Supabase free:** about 1 GB of files is around 200
four-minute MP3s. Each full listen of a 5 MB song uses 5 MB of the 5 GB
monthly transfer, so about 1,000 listens a month.

**Suggested path:** start everything on free tiers while you test with friends.
Before printing codes for real gifts, move Supabase to Pro ($25 a month). Then
switch Vercel to Pro if and when you start selling.

## 3. Buy the domain (you)

Buy it from any well-known registrar (for example Cloudflare, Namecheap or
Porkbun). Then:

- Turn on auto-renew and registrar (transfer) lock.
- Add it to your calendar a month before each renewal anyway.

## 4. Production Supabase project (you, then commands)

Use a **separate** project from `totato-dev`, so tests never touch real gifts.

1. **(you)** In Supabase, create a project, e.g. `totato-prod`:
   - **Region:** closest to most listeners (for example Mumbai for India).
     It can't be changed later.
   - **Database password:** generate a strong one and store it in your
     password manager.
   - Same security choices as dev: **Data API auto-grant off**, **automatic
     RLS on**.
2. **Apply the migrations.** The CLI is linked to dev, so link to prod, push,
   then link back:

   ```bash
   npx supabase link --project-ref <prod-ref>
   npx supabase db push --remote
   npx supabase link --project-ref uxxcdgttvmospnpybwwj
   ```

   A fresh project has no files to move, so `scripts/move-storage-files.mts`
   is **not** needed. Both storage-key migrations simply apply in order.
3. **(you)** Authentication settings: see [SECURITY.md](SECURITY.md). In short:
   - Confirm email: on.
   - Minimum password length: 8.
   - The two `token_hash` email templates.
   - **URL configuration**: Site URL `https://<your-domain>`, redirect URL
     `https://<your-domain>/**`. Remove any localhost entries.

## 5. Email through Resend (you)

Supabase's built-in email only sends a few messages an hour and is meant
for testing only.

1. Create a Resend account and add your domain. Then add the DNS records it
   shows (SPF/DKIM) at your registrar and wait until Resend says
   **Verified**.
2. Create an API key that can only send emails.
3. In Supabase prod: **Authentication → Emails → SMTP settings**:
   - Host `smtp.resend.com`, port `465`.
   - Username `resend`, password: the API key.
   - Sender: e.g. `Totato <no-reply@your-domain>`.
4. Raise the email rate limit in **Authentication → Rate limits** if needed.

## 6. Vercel (you, guided)

1. Import the GitHub repository in Vercel. The framework is detected as
   Next.js, and the default build settings are correct.
2. **Environment variables, Production only:**

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | prod project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | prod publishable key |
   | `SUPABASE_SECRET_KEY` | prod secret key (mark as **Sensitive**) |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>`, with no trailing slash |
   | `CRON_SECRET` | output of `openssl rand -hex 32` (mark as **Sensitive**) |
   | `NEXT_PUBLIC_MAX_AUDIO_MB` | `50` |
   | `NEXT_PUBLIC_MAX_AUDIO_DURATION_SECONDS` | `900` |
   | `NEXT_PUBLIC_MAX_COVER_MB` | `5` |

   **Preview** deployments should use the **dev** project's values, so
   previews never touch real gifts. Their QR codes show the
   "development — don't print" warning automatically.

   The production build **refuses to start** if `NEXT_PUBLIC_SITE_URL` isn't
   a permanent `https://` domain or `CRON_SECRET` is missing.
3. **Domains:** add `<your-domain>` (and `www.` redirecting to it). Then add
   the DNS records Vercel shows at your registrar. HTTPS is automatic.
4. **Function region:** in Project Settings → Functions, pick the region
   nearest your Supabase project, so pages load faster.
5. The daily cleanup in [vercel.json](vercel.json) runs at 03:00 UTC.
   Vercel sends `CRON_SECRET` automatically.

## 6b. Trial run on a temporary vercel.app address

To try production before buying a domain:

- Set `NEXT_PUBLIC_SITE_URL` to the project's Vercel address, e.g.
  `https://totato-xyz.vercel.app`, and add `ALLOW_TEMPORARY_SITE_URL` = `true`.
- In Supabase prod, use that address as the Site URL and redirect URL.
- QR codes work, but every one is labelled **"don't print"**. They'll break
  as soon as you switch to the real domain.

When you get the domain: set `NEXT_PUBLIC_SITE_URL` to it, **delete**
`ALLOW_TEMPORARY_SITE_URL`, update the Supabase URLs, and redeploy.

## 7. Launch checklist

On the live site, from a phone on mobile data (not your Wi-Fi):

- [ ] Register with a real email. The confirmation email arrives from your
      domain and its link opens on the phone.
- [ ] "Forgot password" works the same way.
- [ ] Upload a recording with a cover and letter.
- [ ] Download the QR PNG, print it (or show it on another screen), scan it
      with a different phone, and check it plays.
- [ ] Edit the title and replace the audio: the same printed code still works.
- [ ] Delete a test recording: its code shows "This recording isn't
      available".
- [ ] Vercel → Cron Jobs → run `/api/cron/cleanup` once and check it
      returns counts.
- [ ] Response headers include `Content-Security-Policy` and
      `Strict-Transport-Security`.

## 8. After launch

- Watch Supabase usage (storage and egress) monthly, especially on free.
- Keep domain auto-renew on and the card current.
- Never put a different domain into `NEXT_PUBLIC_SITE_URL` once codes exist.
- Rotate `SUPABASE_SECRET_KEY` and `CRON_SECRET` if they're ever exposed.
