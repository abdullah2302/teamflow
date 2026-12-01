"use client";

import { useActionState } from "react";

import { TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { requestPasswordReset } from "../actions";

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(requestPasswordReset, initialFormState);

  if (state.status === "success") {
    return (
      <div
        role="status"
        className="border-edge bg-lime text-ink mt-7 rounded-2xl border-2 p-6"
      >
        <p className="font-display text-2xl font-extrabold">Check your email</p>
        <p className="mt-2 text-sm font-medium">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@company.com"
        required
        defaultValue={state.values?.email}
        error={state.errors?.email}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Sending..." className="btn-ink w-full">
        Send reset link
      </SubmitButton>
    </form>
  );
}
