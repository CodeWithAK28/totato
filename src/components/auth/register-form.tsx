"use client";

import { useActionState } from "react";
import { registerAction } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/validation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, initialFormState);

  if (state.status === "success") {
    return (
      <div className="flex flex-col gap-3">
        <Alert tone="success">{state.message}</Alert>
        <p className="text-sm text-muted">
          Can&apos;t find it? Check your spam folder. The link works once and expires after a while.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {state.status === "error" && state.message && <Alert tone="error">{state.message}</Alert>}

      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.email}
        errors={state.fieldErrors?.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        errors={state.fieldErrors?.password}
      />
      <TextField
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.confirmPassword}
      />

      <Button type="submit" pending={pending} pendingLabel="Creating account…">
        Create account
      </Button>
    </form>
  );
}
