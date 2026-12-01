"use client";

import Link from "next/link";
import { useActionState } from "react";

import { TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { signIn } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState(signIn, initialFormState);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <input type="hidden" name="next" value={next ?? ""} />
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
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Your password"
        required
        error={state.errors?.password}
      />
      <div className="-mt-2 text-right">
        <Link href="/forgot-password" className="text-brand text-sm font-bold underline">
          Forgot password?
        </Link>
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Logging in..." className="btn-ink w-full">
        Log in
      </SubmitButton>
    </form>
  );
}
