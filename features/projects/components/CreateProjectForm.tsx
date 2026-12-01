"use client";

import { useActionState } from "react";

import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { createProject } from "../actions";

interface CreateProjectFormProps {
  workspace: string;
  /** The signed-in member, preselected as owner. */
  currentMemberId?: string;
  members: { id: string; name: string }[];
}

export function CreateProjectForm({
  workspace,
  currentMemberId,
  members,
}: CreateProjectFormProps) {
  const [state, formAction] = useActionState(
    createProject.bind(null, workspace),
    initialFormState,
  );
  const v = state.values;

  return (
    <form action={formAction} className="sticker max-w-2xl space-y-5 p-6">
      <TextField
        label="Project name"
        name="name"
        placeholder="Website relaunch"
        required
        defaultValue={v?.name}
        error={state.errors?.name}
      />
      <TextAreaField
        label="Description"
        name="description"
        placeholder="What is this project about?"
        defaultValue={v?.description}
        error={state.errors?.description}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Status"
          name="status"
          defaultValue={v?.status ?? "PLANNING"}
          options={[
            { value: "PLANNING", label: "Planning" },
            { value: "ACTIVE", label: "Active" },
            { value: "DONE", label: "Done" },
          ]}
          error={state.errors?.status}
        />
        <TextField
          label="Due date"
          name="dueDate"
          type="date"
          defaultValue={v?.dueDate}
          error={state.errors?.dueDate}
        />
      </div>
      <SelectField
        label="Owner"
        name="ownerId"
        defaultValue={v?.ownerId ?? currentMemberId ?? members[0]?.id}
        options={members.map((m) => ({ value: m.id, label: m.name }))}
        error={state.errors?.ownerId}
      />
      <CheckboxField
        name="isPublic"
        label="Make this project public"
        hint="Anyone with the link can see a read-only page (no assignees)."
        defaultChecked={v?.isPublic === "on"}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Creating...">Create project</SubmitButton>
    </form>
  );
}
