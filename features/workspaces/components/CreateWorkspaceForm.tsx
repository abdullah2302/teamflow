"use client";

import { useActionState } from "react";

import { TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { createWorkspace } from "../actions";

export function CreateWorkspaceForm() {
  const [state, formAction] = useActionState(createWorkspace, initialFormState);

  return (
    <form action={formAction} className="space-y-5">
      <TextField
        label="Team name"
        name="name"
        placeholder="Acme Studio"
        required
        hint="You become the owner of this team."
        defaultValue={state.values?.name}
        error={state.errors?.name}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Creating..." className="w-full">
        Create team
      </SubmitButton>
    </form>
  );
}
