"use client";

import { useActionState } from "react";

import { FormMessage } from "@/features/forms/components/FormMessage";
import { TextField } from "@/features/forms/components/Fields";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { deleteWorkspace } from "../actions";

export function DeleteWorkspaceForm({
  workspace,
  name,
}: {
  workspace: string;
  name: string;
}) {
  const [state, formAction] = useActionState(
    deleteWorkspace.bind(null, workspace),
    initialFormState,
  );

  return (
    <form action={formAction} className="mt-4 space-y-3">
      <TextField
        label={`Type "${name}" to confirm`}
        name="confirmation"
        required
        autoComplete="off"
        placeholder={name}
        defaultValue={state.status === "error" ? state.values?.confirmation : undefined}
        error={state.errors?.confirmation}
      />
      <FormMessage state={state} />
      <SubmitButton
        pendingLabel="Deleting workspace..."
        className="border-2 border-red-600 bg-red-600 text-white hover:bg-red-700"
      >
        Delete workspace permanently
      </SubmitButton>
    </form>
  );
}
