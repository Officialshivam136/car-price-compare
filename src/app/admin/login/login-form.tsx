"use client";

import { useActionState } from "react";
import { ErrorSummary, Field } from "../../form-parts.tsx";
import { loginAction } from "../actions.ts";

export function LoginForm() {
  const [{ errors }, action, pending] = useActionState(loginAction, { errors: {} });
  return (
    <form action={action} className="card">
      <Field name="password" label="Password" type="password" autoComplete="current-password" required errors={errors} />
      <ErrorSummary errors={errors} />
      <button type="submit" disabled={pending}>
        {pending ? "Checking…" : "Sign in"}
      </button>
    </form>
  );
}
