import type { TextareaHTMLAttributes } from "react";

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  name: string;
  hint?: string;
  errors?: string[];
  /** Shows "123 / 1000" under the field. */
  count?: { value: number; max: number };
};

export function TextArea({ label, name, hint, errors, count, id, className = "", ...props }: TextAreaProps) {
  const inputId = id ?? name;
  const hasError = Boolean(errors?.length);
  const describedBy = [hint ? `${inputId}-hint` : null, hasError ? `${inputId}-error` : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={inputId}
        name={name}
        aria-invalid={hasError || undefined}
        aria-describedby={describedBy || undefined}
        className={`min-h-24 rounded-xl border border-border bg-surface px-3.5 py-3 text-base leading-relaxed outline-none transition focus:border-accent focus:ring-3 focus:ring-accent/20 aria-invalid:border-danger ${className}`}
        {...props}
      />
      <div className="flex items-start justify-between gap-3 text-sm">
        <div>
          {hasError ? (
            <p id={`${inputId}-error`} className="text-danger">
              {errors![0]}
            </p>
          ) : (
            hint && (
              <p id={`${inputId}-hint`} className="text-muted">
                {hint}
              </p>
            )
          )}
        </div>
        {count && (
          <p className={`shrink-0 tabular-nums ${count.value > count.max ? "text-danger" : "text-muted"}`}>
            {count.value.toLocaleString()} / {count.max.toLocaleString()}
          </p>
        )}
      </div>
    </div>
  );
}
