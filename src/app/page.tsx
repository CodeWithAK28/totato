import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { GiftPreview } from "@/components/landing/gift-preview";
import { Alert } from "@/components/ui/alert";
import { getCurrentUser } from "@/lib/auth/dal";
import { publicEnv, uploadLimits } from "@/lib/env/public";
import { generateQrSvgDataUrl } from "@/lib/qr/qr-code";

const primaryButton =
  "inline-flex h-12 items-center justify-center rounded-xl bg-accent px-6 text-base font-semibold text-accent-foreground shadow-sm transition hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/40";
const secondaryButton =
  "inline-flex h-12 items-center justify-center rounded-xl border border-border bg-surface px-6 text-base font-semibold transition hover:bg-background focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30";

const OCCASIONS = [
  "Birthdays",
  "Weddings & anniversaries",
  "Long-distance love",
  "Lullabies",
  "Graduations",
  "Thank-yous",
  "Memorials",
  "Just because",
];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const [params, user, qrDataUrl] = await Promise.all([
    searchParams,
    getCurrentUser(),
    generateQrSvgDataUrl(`${publicEnv.siteUrl}/`),
  ]);
  const maxMinutes = Math.round(uploadLimits.audioMaxDurationSeconds / 60);
  const start = user
    ? { href: "/upload", label: "Upload a recording" }
    : { href: "/register", label: "Create your first gift" };

  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
          {user ? (
            <Link href="/dashboard" className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover">
              Your dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="rounded-xl px-3 py-2 text-sm font-semibold whitespace-nowrap hover:bg-surface">
                Log in
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold whitespace-nowrap text-accent-foreground hover:bg-accent-hover"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="flex flex-1 flex-col">
        {params.account_deleted && (
          <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
            <Alert tone="info">Your account and all your recordings have been deleted.</Alert>
          </div>
        )}

        {/* Hero */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-24">
          <div className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-left">
            <p className="rounded-full border border-border bg-surface px-3 py-1 text-sm font-medium text-muted">
              Songs, messages &amp; memories — as a QR gift
            </p>
            <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              A song they can <span className="text-accent">scan, hear</span> and keep.
            </h1>
            <p className="max-w-lg text-lg text-pretty text-muted">
              Upload a recording, add a cover and a few words from the heart. Totato turns it into a QR code for a
              card, a frame or a gift. One scan and it plays, with no app and no sign-up for them.
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link href={start.href} className={primaryButton}>
                {start.label}
              </Link>
              <a href="#how-it-works" className={secondaryButton}>
                How it works
              </a>
            </div>
          </div>
          <GiftPreview qrDataUrl={qrDataUrl} />
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-8 border-y border-border bg-surface">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 id="how-heading" className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
              Three steps to a gift that plays
            </h2>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              <Step number={1} title="Upload your recording">
                A song you sang, a voice message, a memory. MP3, WAV or M4A (including iPhone Voice Memos), up to{" "}
                {maxMinutes} minutes.
              </Step>
              <Step number={2} title="Make it personal">
                Give it a title, a cover photo and a letter they&apos;ll read while they listen.
              </Step>
              <Step number={3} title="Print the QR code">
                Download a print-ready code for a card, frame or gift box. They scan it with their phone camera and
                hear your voice.
              </Step>
            </ol>
          </div>
        </section>

        {/* Occasions */}
        <section aria-labelledby="occasions-heading" className="mx-auto w-full max-w-6xl px-4 py-16 text-center sm:px-6">
          <h2 id="occasions-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            For the moments words alone can&apos;t carry
          </h2>
          <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-2.5">
            {OCCASIONS.map((occasion) => (
              <li key={occasion} className="rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium">
                {occasion}
              </li>
            ))}
          </ul>
        </section>

        {/* Trust */}
        <section aria-labelledby="private-heading" className="bg-surface">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <h2 id="private-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  Personal, and kept that way
                </h2>
                <p className="mt-4 text-muted text-pretty">
                  A gift page shows the recording, its cover and your letter. Nothing else: no profile, no other
                  recordings, no ads.
                </p>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2">
                <Feature title="Nothing to install">
                  Listeners just scan with their camera. No app, no account.
                </Feature>
                <Feature title="Not on search engines">
                  Gift pages are never listed. Only people with the code or link can open them.
                </Feature>
                <Feature title="Edit without reprinting">
                  Change the title, cover, letter or even the audio. The printed code keeps working.
                </Feature>
                <Feature title="Yours to remove">
                  Delete a recording and its code stops working straight away.
                </Feature>
              </ul>
            </div>
            <p className="mt-10 text-sm text-muted">
              Anyone who has the code or link can listen, so share it with the people you mean it for.
            </p>
          </div>
        </section>

        {/* Final call to action */}
        <section className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-4 py-20 text-center sm:px-6">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Someone would love to hear your voice.
          </h2>
          <Link href={start.href} className={primaryButton}>
            {start.label}
          </Link>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Totato</p>
          <p>Made for the people you love.</p>
        </div>
      </footer>
    </div>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-6">
      <span className="grid size-10 place-items-center rounded-full bg-accent text-lg font-semibold text-accent-foreground">
        {number}
      </span>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-muted text-pretty">{children}</p>
    </li>
  );
}

function Feature({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 size-5 shrink-0 fill-none stroke-accent stroke-[2.5]">
        <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted text-pretty">{children}</p>
      </div>
    </li>
  );
}
