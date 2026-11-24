"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatDuration } from "@/lib/recordings/file-types";

/**
 * iPhones/iPads ignore volume changes from web pages (hardware buttons only),
 * so we only show a volume slider where it actually works. Checked once in
 * the browser; the server render assumes "no" to avoid a mismatch.
 */
let volumeSupportCache: boolean | null = null;
function canChangeVolume(): boolean {
  if (volumeSupportCache === null) {
    const probe = new Audio();
    probe.volume = 0.5;
    volumeSupportCache = probe.volume === 0.5;
  }
  return volumeSupportCache;
}
const noopSubscribe = () => () => {};

type Props = {
  publicId: string;
  initialSrc: string | null;
  title: string;
  coverUrl: string | null;
  knownDuration: number | null;
};

/**
 * Accessible, touch-friendly player for the public listening page.
 *
 * - Never autoplays (browsers block it, and it's nicer to let the listener choose).
 * - Uses the browser's own <audio> engine, which streams with HTTP range
 *   requests, so long recordings start quickly and seeking doesn't re-download.
 * - If the private audio link has expired (page left open for hours), it asks
 *   the server for a fresh one and carries on from the same spot.
 */
export function AudioPlayer({ publicId, initialSrc, title, coverUrl, knownDuration }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const resumeAt = useRef<number | null>(null);
  const triedRefresh = useRef(false);

  const [src, setSrc] = useState(initialSrc);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(knownDuration ?? 0);
  const [volume, setVolume] = useState(1);
  const volumeSupported = useSyncExternalStore(noopSubscribe, canChangeVolume, () => false);
  const [error, setError] = useState<string | null>(initialSrc ? null : "This recording can't be loaded right now.");

  // Lock-screen / notification controls on phones.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: "A recording for you",
      artwork: coverUrl ? [{ src: coverUrl, sizes: "512x512" }] : [],
    });
    navigator.mediaSession.setActionHandler("play", () => audioRef.current?.play());
    navigator.mediaSession.setActionHandler("pause", () => audioRef.current?.pause());
  }, [title, coverUrl]);

  async function refreshSource(): Promise<boolean> {
    try {
      const res = await fetch(`/api/listen/${publicId}/audio-url`, { cache: "no-store" });
      if (!res.ok) return false;
      const { url } = (await res.json()) as { url?: string };
      if (!url) return false;
      resumeAt.current = audioRef.current?.currentTime ?? 0;
      setSrc(url);
      return true;
    } catch {
      return false;
    }
  }

  async function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);

    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (!src) {
      // Retry button after a failed load.
      triedRefresh.current = false;
      if (!(await refreshSource())) setError("We couldn't load this recording. Check your connection and try again.");
      return;
    }
    try {
      await audio.play();
    } catch {
      // Autoplay-style rejections are rare after a tap, but handle them politely.
      setError("Tap play again to start the recording.");
    }
  }

  async function onError() {
    // Most likely an expired link: refresh once, then give up with a clear message.
    if (!triedRefresh.current) {
      triedRefresh.current = true;
      if (await refreshSource()) return;
    }
    setPlaying(false);
    setBuffering(false);
    setSrc(null);
    setError("We couldn't play this recording. Check your connection and try again.");
  }

  function onLoadedMetadata() {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
    if (resumeAt.current !== null) {
      audio.currentTime = resumeAt.current;
      resumeAt.current = null;
      audio.play().catch(() => {});
    }
  }

  function seek(seconds: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    setCurrent(seconds);
  }

  function changeVolume(value: number) {
    const audio = audioRef.current;
    if (audio) audio.volume = value;
    setVolume(value);
  }

  const progress = duration > 0 ? (current / duration) * 100 : 0;

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-border bg-surface p-5 shadow-sm">
      <audio
        ref={audioRef}
        src={src ?? undefined}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onLoadedMetadata={onLoadedMetadata}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        onError={onError}
      />

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause" : error && !src ? "Try again" : "Play"}
          className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground shadow-md transition hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/40 active:scale-95"
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(current, duration || 0)}
            onChange={(e) => seek(Number(e.target.value))}
            disabled={!duration}
            aria-label="Seek"
            aria-valuetext={`${formatDuration(current)} of ${formatDuration(duration)}`}
            className="player-range w-full"
            style={{ "--progress": `${progress}%` } as React.CSSProperties}
          />
          <div className="flex justify-between text-sm tabular-nums text-muted">
            <span>{formatDuration(current)}</span>
            <span aria-live="polite">{buffering ? "Loading…" : formatDuration(duration)}</span>
          </div>
        </div>
      </div>

      {volumeSupported && (
        <label className="flex items-center gap-3 text-sm text-muted">
          <VolumeIcon />
          <span className="sr-only">Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => changeVolume(Number(e.target.value))}
            className="player-range w-full max-w-40"
            style={{ "--progress": `${volume * 100}%` } as React.CSSProperties}
          />
        </label>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function PlayIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-1 size-7 fill-current">
      <path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 fill-current">
      <rect x="6" y="4" width="4.5" height="16" rx="1.2" />
      <rect x="13.5" y="4" width="4.5" height="16" rx="1.2" />
    </svg>
  );
}

function VolumeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 fill-current">
      <path d="M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Z" />
    </svg>
  );
}
