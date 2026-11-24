import type { InputHTMLAttributes } from "react";

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  errors?: string[];
  hint?: string;
};

/** Labelled input with accessible error text (announced by screen readers). */
export function TextField({ label, name, errors, hint, id, ...inputProps }: TextFieldProps) {
  const inputId = id ?? name;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const hasError = Boolean(errors?.length);
  const describedBy = [hint ? hintId : null, hasError ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={inputId}
        name={name}
        aria-invalid={hasError || undefined}
        aria-describedby={describedBy || undefined}
        className="h-11 rounded-xl border border-border bg-surface px-3.5 text-base outline-none transition focus:border-accent focus:ring-3 focus:ring-accent/20 aria-invalid:border-danger"
        {...inputProps}
      />
      {hint && !hasError && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {hasError && (
        <p id={errorId} className="text-sm text-danger">
          {errors![0]}
        </p>
      )}
    </div>
  );
}
