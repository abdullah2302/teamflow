"use client";

import { useActionState } from "react";

import { SelectField, TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { addMember } from "../actions";

export function AddMemberForm({ workspace }: { workspace: string }) {
  const [state, formAction] = useActionState(
    addMember.bind(null, workspace),
    initialFormState,
  );

  return (
    <form action={formAction} className="sticker space-y-4 p-5">
      <h2 className="font-display text-xl font-extrabold">Invite a member</h2>
      <p className="text-ink-soft text-sm">
        They join automatically when they sign up or log in with this email.
      </p>
      <TextField
        label="Name"
        name="name"
        required
        defaultValue={state.status === "error" ? state.values?.name : undefined}
        error={state.errors?.name}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        required
        defaultValue={state.status === "error" ? state.values?.email : undefined}
        error={state.errors?.email}
      />
      <SelectField
        label="Role"
        name="role"
        defaultValue={state.values?.role ?? "MEMBER"}
        options={[
          { value: "MEMBER", label: "Member" },
          { value: "ADMIN", label: "Admin" },
        ]}
        error={state.errors?.role}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Inviting...">Invite member</SubmitButton>
    </form>
  );
}
