"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/lib/auth/actions";
import { initialFormState } from "@/lib/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initialFormState);

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {state.status === "error" && state.message && <Alert tone="error">{state.message}</Alert>}

      <input type="hidden" name="next" value={next ?? ""} />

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
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.password}
      />

      <div className="-mt-1 text-right">
        <Link href="/forgot-password" className="text-sm text-muted underline-offset-4 hover:underline">
          Forgot password?
        </Link>
      </div>

      <Button type="submit" pending={pending} pendingLabel="Logging in…">
        Log in
      </Button>
    </form>
  );
}
