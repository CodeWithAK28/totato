import { z } from "zod";
import { uploadLimits } from "@/lib/env/public";

/**
 * Validation for recording details and upload requests.
 * Shared by the upload form and the server; the server's check is the one
 * that counts. Lengths match the database constraints exactly.
 */

export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 1000;
export const LETTER_MAX = 5000;

/** Trim, normalise Windows line endings, and turn "" into null. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .max(max * 2) // generous pre-trim guard against giant payloads
    .transform((value) => value.replace(/\r\n/g, "\n").trim())
    .pipe(z.string().max(max, `${label} can be at most ${max} characters.`))
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional()
    .transform((value) => value ?? null);

export const recordingDetailsSchema = z.object({
  title: z
    .string()
    .transform((value) => value.trim())
    .pipe(
      z
        .string()
        .min(1, "Give your recording a title.")
        .max(TITLE_MAX, `Keep the title under ${TITLE_MAX} characters.`),
    ),
  description: optionalText(DESCRIPTION_MAX, "Description"),
  personalLetter: optionalText(LETTER_MAX, "Your letter"),
});

export type RecordingDetails = z.output<typeof recordingDetailsSchema>;

/** What the browser tells the server before uploading. Re-checked after upload. */
export const draftRequestSchema = recordingDetailsSchema.extend({
  audio: z.object({
    fileName: z.string().min(1).max(255),
    sizeBytes: z
      .number()
      .int()
      .positive("The audio file is empty.")
      .max(uploadLimits.audioMaxBytes, "That audio file is too large."),
    durationSeconds: z
      .number()
      .positive()
      // small tolerance for rounding in different browsers
      .max(uploadLimits.audioMaxDurationSeconds + 1, "That recording is too long."),
  }),
  cover: z
    .object({
      fileName: z.string().min(1).max(255),
      sizeBytes: z
        .number()
        .int()
        .positive("The cover image is empty.")
        .max(uploadLimits.coverMaxBytes, "That cover image is too large."),
    })
    .nullable(),
});

export type DraftRequest = z.input<typeof draftRequestSchema>;
