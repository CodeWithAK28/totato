import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AudioPlayer } from "@/components/listen/audio-player";
import { CoverImage } from "@/components/recordings/cover-image";
import { getPublicRecording } from "@/lib/recordings/public";

/**
 * PUBLIC listening page — what someone sees after scanning a QR code.
 *
 * Separate from the creator app on purpose: no login, no navigation, no
 * dashboard, no account details, no other recordings. Just the gift.
 * It lives outside the (creator) and (auth) route groups, so none of their
 * layouts or login checks ever run here, and the proxy skips /listen entirely.
 */

// Never index or archive private gifts; never send this URL to other sites.
const PRIVATE_PAGE_ROBOTS = { index: false, follow: false, nocache: true } as const;

export async function generateMetadata({ params }: PageProps<"/listen/[publicId]">): Promise<Metadata> {
  await connection();
  const { publicId } = await params;
  const recording = await getPublicRecording(publicId).catch(() => null);
  return {
    title: recording ? { absolute: recording.title } : { absolute: "Recording unavailable" },
    description: recording ? "A recording shared with you." : undefined,
    robots: PRIVATE_PAGE_ROBOTS,
    referrer: "no-referrer",
  };
}

export default async function ListenPage({ params }: PageProps<"/listen/[publicId]">) {
  // Render fresh on every visit: a deleted recording must disappear at once.
  await connection();
  const { publicId } = await params;
  const recording = await getPublicRecording(publicId);
  if (!recording) notFound();

  return (
    <main className="flex flex-1 justify-center px-4 py-8 sm:py-14">
      <article className="flex w-full max-w-md flex-col gap-6">
        <CoverImage
          src={recording.coverUrl}
          alt={`Cover image for ${recording.title}`}
          sizes="(max-width: 480px) 100vw, 448px"
          priority
          className="aspect-square w-full rounded-3xl shadow-lg"
        />

        <header className="flex flex-col gap-2 text-center">
          <p className="text-sm font-medium tracking-wide text-accent uppercase">A recording for you</p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance break-words">{recording.title}</h1>
          {recording.description && (
            <p className="text-pretty whitespace-pre-line break-words text-muted">{recording.description}</p>
          )}
        </header>

        <AudioPlayer
          publicId={publicId}
          initialSrc={recording.audioUrl}
          title={recording.title}
          coverUrl={recording.coverUrl}
          knownDuration={recording.durationSeconds}
        />

        {recording.personalLetter && (
          <section
            aria-labelledby="letter-heading"
            className="rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8"
          >
            <h2 id="letter-heading" className="mb-4 text-sm font-medium tracking-wide text-accent uppercase">
              A note for you
            </h2>
            {/* Plain text only (React escapes it), keeping the writer's line breaks. */}
            <p className="text-lg leading-relaxed whitespace-pre-line break-words">{recording.personalLetter}</p>
          </section>
        )}
      </article>
    </main>
  );
}
