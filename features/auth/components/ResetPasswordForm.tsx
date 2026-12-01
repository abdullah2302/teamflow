"use client";

import { useActionState } from "react";

import { TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { updatePassword } from "../actions";

export function ResetPasswordForm() {
  const [state, formAction] = useActionState(updatePassword, initialFormState);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <TextField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        required
        error={state.errors?.password}
      />
      <TextField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        error={state.errors?.confirmPassword}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving..." className="btn-ink w-full">
        Save new password
      </SubmitButton>
    </form>
  );
}
