"use client";

import { startTransition } from "react";
import type { Errors } from "../lib/quote-validation.ts";

/** Submits through the server action without React 19 clearing the inputs afterwards. */
export function keepValues(action: (data: FormData) => void) {
  return (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  };
}

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  name: string;
  label: string;
  hint?: string;
  errors: Errors;
  rupees?: boolean;
};

export function Field({ name, label, hint, errors, rupees, type = "text", ...input }: FieldProps) {
  const error = errors[name];
  const control = (
    <input
      id={name}
      name={name}
      type={type}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${name}-error` : undefined}
      {...input}
    />
  );
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {rupees ? (
        <div className="money">
          <span aria-hidden="true">₹</span>
          {control}
        </div>
      ) : (
        control
      )}
      {hint && <span className="hint">{hint}</span>}
      <FieldError name={name} errors={errors} />
    </div>
  );
}

export function FieldError({ name, errors }: { name: string; errors: Errors }) {
  if (!errors[name]) return null;
  return (
    <p className="error" id={`${name}-error`}>
      {errors[name]}
    </p>
  );
}

export function ErrorSummary({ errors }: { errors: Errors }) {
  const count = Object.keys(errors).length;
  if (count === 0) return null;
  return (
    <p className="error" role="alert">
      {errors.form ?? `Please fix ${count} ${count === 1 ? "problem" : "problems"} above.`}
    </p>
  );
}
