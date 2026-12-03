"use client";

import { useActionState } from "react";

import { TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { renameWorkspace } from "../actions";

export function RenameWorkspaceForm({
  workspace,
  name,
}: {
  workspace: string;
  name: string;
}) {
  const [state, formAction] = useActionState(
    renameWorkspace.bind(null, workspace),
    initialFormState,
  );

  return (
    <form action={formAction} className="sticker space-y-4 p-5">
      <h2 className="font-display text-xl font-extrabold">Workspace name</h2>
      <TextField
        label="Name"
        name="name"
        required
        defaultValue={state.values?.name ?? name}
        error={state.errors?.name}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving...">Save name</SubmitButton>
    </form>
  );
}
