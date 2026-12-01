"use client";

import { useActionState } from "react";

import { TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { signUp } from "../actions";

export function SignupForm() {
  const [state, formAction] = useActionState(signUp, initialFormState);

  if (state.status === "success") {
    return (
      <div
        role="status"
        className="border-edge bg-lime text-ink mt-7 rounded-2xl border-2 p-6"
      >
        <p className="font-display text-2xl font-extrabold">Check your email</p>
        <p className="mt-2 text-sm font-medium">{state.message}</p>
        <p className="mt-3 text-xs">Cannot find it? Look in your spam folder.</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <TextField
        label="Full name"
        name="name"
        autoComplete="name"
        placeholder="Your name"
        required
        defaultValue={state.values?.name}
        error={state.errors?.name}
      />
      <TextField
        label="Work email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@company.com"
        required
        defaultValue={state.values?.email}
        error={state.errors?.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        required
        error={state.errors?.password}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Creating account..." className="btn-ink w-full">
        Create account
      </SubmitButton>
    </form>
  );
}
