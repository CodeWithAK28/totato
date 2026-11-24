"use client";

import { useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";

export type FileDropProps = {
  id: string;
  accept: string;
  label: string;
  hint: string;
  disabled?: boolean;
  error?: string;
  onFile: (file: File | undefined) => void;
  children?: ReactNode;
};

/** A large, touch-friendly file picker that also accepts drag-and-drop. */
export function FileDrop({ id, accept, label, hint, disabled, error, onFile, children }: FileDropProps) {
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
