"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { publicEnv, uploadLimits } from "@/lib/env/public";
import {
  AUDIO_ACCEPT,
  COVER_ACCEPT,
  audioMimeFromFileName,
  coverMimeFromFileName,
  formatBytes,
  formatDuration,
} from "@/lib/recordings/file-types";
import { DESCRIPTION_MAX, LETTER_MAX, TITLE_MAX, recordingDetailsSchema } from "@/lib/recordings/schema";
import { optimizeCover, readAudioDuration, uploadWithProgress, UploadError } from "@/lib/recordings/browser-files";
import { cancelUploadAction, finishUploadAction, startUploadAction } from "@/lib/recordings/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import { DefaultCover } from "./default-cover";

type SelectedAudio = { file: File; durationSeconds: number };
type SelectedCover = { blob: Blob; fileName: string; previewUrl: string; originalSize: number };
type Stage = "idle" | "preparing" | "uploading" | "finishing";
type FieldErrors = Partial<Record<"audio" | "cover" | "title" | "description" | "personalLetter", string>>;

const STAGE_LABEL: Record<Exclude<Stage, "idle">, string> = {
  preparing: "Getting ready…",
  uploading: "Uploading",
  finishing: "Checking your files…",
};

export function UploadForm() {
  const router = useRouter();

  const [audio, setAudio] = useState<SelectedAudio | null>(null);
  const [audioChecking, setAudioChecking] = useState(false);
  const [cover, setCover] = useState<SelectedCover | null>(null);
  const [coverProcessing, setCoverProcessing] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [letter, setLetter] = useState("");

  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0); // 0–100
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const busy = stage !== "idle";

  // Warn before closing the tab mid-upload.
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  // Free the preview image's memory when it changes or the page closes.
  useEffect(() => () => {
    if (cover) URL.revokeObjectURL(cover.previewUrl);
  }, [cover]);

  // ---------------------------------------------------------- file pickers

  async function chooseAudio(file: File | undefined) {
    setFormError(null);
    if (!file) return;
    if (!audioMimeFromFileName(file.name)) {
      return setErrors((e) => ({ ...e, audio: "Please choose an MP3, WAV or M4A file." }));
    }
    if (file.size === 0) return setErrors((e) => ({ ...e, audio: "That file is empty." }));
    if (file.size > uploadLimits.audioMaxBytes) {
      return setErrors((e) => ({
        ...e,
        audio: `That file is ${formatBytes(file.size)}. The limit is ${formatBytes(uploadLimits.audioMaxBytes)}.`,
      }));
    }

    setAudioChecking(true);
    const duration = await readAudioDuration(file);
    setAudioChecking(false);

    if (duration === null) {
      return setErrors((e) => ({
        ...e,
        audio: "We couldn't play that file. It may be damaged or in an unusual format — try exporting it as MP3 or M4A.",
      }));
    }
    if (duration > uploadLimits.audioMaxDurationSeconds + 1) {
      return setErrors((e) => ({
        ...e,
        audio: `That recording is ${formatDuration(duration)} long. The limit is ${formatDuration(uploadLimits.audioMaxDurationSeconds)}.`,
      }));
    }

    setErrors((e) => ({ ...e, audio: undefined }));
    setAudio({ file, durationSeconds: duration });
    // Suggest a title from the file name if none yet.
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, TITLE_MAX));
  }

  async function chooseCover(file: File | undefined) {
    setFormError(null);
    if (!file) return;
    if (!coverMimeFromFileName(file.name)) {
      return setErrors((e) => ({ ...e, cover: "Please choose a JPEG, PNG or WebP image." }));
    }
    setCoverProcessing(true);
    const optimized = await optimizeCover(file);
    setCoverProcessing(false);

    if (optimized.blob.size > uploadLimits.coverMaxBytes) {
      return setErrors((e) => ({
        ...e,
        cover: `That image is ${formatBytes(optimized.blob.size)}. The limit is ${formatBytes(uploadLimits.coverMaxBytes)}.`,
      }));
    }
    setErrors((e) => ({ ...e, cover: undefined }));
    setCover({
      ...optimized,
      previewUrl: URL.createObjectURL(optimized.blob),
      originalSize: file.size,
    });
  }

  // ---------------------------------------------------------- submit

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return; // guards against double submits
    setFormError(null);

    const details = recordingDetailsSchema.safeParse({ title, description, personalLetter: letter });
    const nextErrors: FieldErrors = {};
    if (!audio) nextErrors.audio = "Choose an audio recording to upload.";
    if (!details.success) {
      for (const issue of details.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        nextErrors[key] ??= issue.message;
      }
    }
    if (Object.keys(nextErrors).length || !audio || !details.success) {
      setErrors(nextErrors);
      return;
    }
    if (!navigator.onLine) {
      setFormError("You seem to be offline. Check your connection and try again.");
      return;
    }

    setErrors({});
    setStage("preparing");
    setProgress(0);

    let recordingId: string | null = null;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const draft = await startUploadAction({
        title: details.data.title,
        description: details.data.description,
        personalLetter: details.data.personalLetter,
        audio: { fileName: audio.file.name, sizeBytes: audio.file.size, durationSeconds: audio.durationSeconds },
        cover: cover ? { fileName: cover.fileName, sizeBytes: cover.blob.size } : null,
      });
      if (!draft.ok) throw new Error(draft.error);
      recordingId = draft.value.recordingId;

      // Upload audio, then cover, with one combined progress bar.
      setStage("uploading");
      const totalBytes = audio.file.size + (cover?.blob.size ?? 0);
      await uploadWithProgress(
        draft.value.audio.signedUrl,
        audio.file,
        draft.value.audio.contentType,
        publicEnv.supabasePublishableKey,
        (loaded) => setProgress(Math.round((loaded / totalBytes) * 100)),
        controller.signal,
      );
      if (cover && draft.value.cover) {
        await uploadWithProgress(
          draft.value.cover.signedUrl,
          cover.blob,
          draft.value.cover.contentType,
          publicEnv.supabasePublishableKey,
          (loaded) => setProgress(Math.round(((audio.file.size + loaded) / totalBytes) * 100)),
          controller.signal,
        );
      }

      setStage("finishing");
      const finished = await finishUploadAction(recordingId);
      if (!finished.ok) {
        recordingId = null; // the server already cleaned up
        throw new Error(finished.error);
      }

      router.push("/dashboard?uploaded=1");
    } catch (error) {
      if (recordingId) await cancelUploadAction(recordingId).catch(() => {});
      setStage("idle");
      setProgress(0);
      if (error instanceof UploadError) {
        setFormError(
          error.kind === "aborted"
            ? "Upload cancelled."
            : error.kind === "network"
              ? "The upload was interrupted. Check your internet connection and try again."
              : "The file storage refused this upload. Please try again.",
        );
      } else {
        setFormError(error instanceof Error && error.message ? error.message : "Something went wrong. Please try again.");
      }
    } finally {
      abortRef.current = null;
    }
  }

  // ---------------------------------------------------------- render

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8" noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}

      {/* 1. Audio */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">1. Your recording</h2>
        <FileDrop
          id="audio"
          accept={AUDIO_ACCEPT}
          disabled={busy}
          onFile={chooseAudio}
          error={errors.audio}
          label={audio ? "Choose a different file" : "Choose an audio file"}
          hint={`MP3, WAV or M4A (iPhone Voice Memos) · up to ${formatBytes(uploadLimits.audioMaxBytes)} and ${Math.round(uploadLimits.audioMaxDurationSeconds / 60)} minutes`}
        >
          {audioChecking ? (
            <p className="text-sm text-muted">Checking your file…</p>
          ) : audio ? (
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
                ♪
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium">{audio.file.name}</p>
                <p className="text-sm text-muted">
                  {formatDuration(audio.durationSeconds)} · {formatBytes(audio.file.size)}
                </p>
              </div>
            </div>
          ) : null}
        </FileDrop>
      </section>

      {/* 2. Cover */}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">
          2. Cover image <span className="font-normal text-muted">(optional)</span>
        </h2>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="size-32 shrink-0 overflow-hidden rounded-2xl border border-border sm:size-36">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of a not-yet-uploaded file
              <img src={cover.previewUrl} alt="Cover preview" className="size-full object-cover" />
            ) : (
              <DefaultCover className="size-full" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <FileDrop
              id="cover"
              accept={COVER_ACCEPT}
              disabled={busy}
              onFile={chooseCover}
              error={errors.cover}
              label={cover ? "Choose a different image" : "Choose an image"}
              hint={
                coverProcessing
                  ? "Preparing image…"
                  : cover
                    ? `Optimised for the web: ${formatBytes(cover.originalSize)} → ${formatBytes(cover.blob.size)}`
                    : "JPEG, PNG or WebP. Skip this to use the default cover shown here."
              }
            />
            {cover && !busy && (
              <button
                type="button"
                onClick={() => setCover(null)}
                className="self-start text-sm font-medium text-muted underline underline-offset-4 hover:text-foreground"
              >
                Remove image and use the default cover
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 3. Details */}
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">3. Details</h2>
        <TextField
          label="Song title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={TITLE_MAX}
          required
          disabled={busy}
          errors={errors.title ? [errors.title] : undefined}
        />
        <TextArea
          label="Description (optional)"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={busy}
          hint="A line or two about the song or the occasion."
          count={{ value: description.length, max: DESCRIPTION_MAX }}
          errors={errors.description ? [errors.description] : undefined}
        />
        <TextArea
          label="Personal letter (optional)"
          name="personalLetter"
          value={letter}
          onChange={(e) => setLetter(e.target.value)}
          disabled={busy}
          rows={6}
          hint="Shown to the listener below the player, like a card inside a gift."
          count={{ value: letter.length, max: LETTER_MAX }}
          errors={errors.personalLetter ? [errors.personalLetter] : undefined}
        />
      </section>

      {/* Submit + progress */}
      <div className="flex flex-col gap-3">
        {busy && (
          <div className="flex flex-col gap-2" aria-live="polite">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{STAGE_LABEL[stage as Exclude<Stage, "idle">]}</span>
              {stage === "uploading" && <span className="tabular-nums text-muted">{progress}%</span>}
            </div>
            <div
              role="progressbar"
              aria-label="Upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={stage === "uploading" ? progress : undefined}
              className="h-2 overflow-hidden rounded-full bg-border"
            >
              <div
                className={`h-full rounded-full bg-accent transition-[width] duration-300 ${stage !== "uploading" ? "w-1/3 animate-pulse" : ""}`}
                style={stage === "uploading" ? { width: `${progress}%` } : undefined}
              />
            </div>
          </div>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {stage === "uploading" && (
            <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}>
              Cancel upload
            </Button>
          )}
          <Button type="submit" pending={busy} pendingLabel="Saving…" disabled={audioChecking || coverProcessing}>
            Save recording
          </Button>
        </div>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ FileDrop

type FileDropProps = {
  id: string;
  accept: string;
  label: string;
  hint: string;
  disabled?: boolean;
  error?: string;
  onFile: (file: File | undefined) => void;
  children?: React.ReactNode;
};

/** A large, touch-friendly file picker that also accepts drag-and-drop. */
function FileDrop({ id, accept, label, hint, disabled, error, onFile, children }: FileDropProps) {
  const [dragging, setDragging] = useState(false);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    onFile(event.target.files?.[0]);
    event.target.value = ""; // allow re-choosing the same file
  }
  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!disabled) onFile(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={`${id}-input`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col gap-3 rounded-2xl border-2 border-dashed p-4 transition sm:p-5 ${
          error ? "border-danger/60" : dragging ? "border-accent bg-accent/5" : "border-border hover:border-accent/60"
        } ${disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        {children}
        <span className="inline-flex h-10 w-fit items-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold">
          {label}
        </span>
        <input
          id={`${id}-input`}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={onChange}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
          aria-invalid={Boolean(error) || undefined}
          className="sr-only"
        />
      </label>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
