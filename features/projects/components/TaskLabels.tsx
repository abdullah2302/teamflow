"use client";

import { useActionState, useTransition } from "react";
import { faTrashCan } from "@fortawesome/free-solid-svg-icons";

import { createWorkspaceLabel, deleteWorkspaceLabel } from "@/features/projects/actions";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SelectField, TextField } from "@/features/forms/components/Fields";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { Icon } from "@/features/icons/Icon";
import { taskLabelColorClass, type TaskLabel } from "@/features/projects/types";
import { initialFormState } from "@/lib/form";
import { pushToast } from "./toast";

export function TaskLabelCheckboxes({
  idPrefix,
  labels,
  selectedIds,
  error,
}: {
  idPrefix: string;
  labels: TaskLabel[];
  selectedIds: string[];
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-bold">Labels</legend>
      {labels.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {labels.map((label) => (
            <label
              key={label.id}
              htmlFor={`${idPrefix}-label-${label.id}`}
              className="border-line flex cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold"
            >
              <input
                id={`${idPrefix}-label-${label.id}`}
                type="checkbox"
                name="labelIds"
                value={label.id}
                defaultChecked={selectedIds.includes(label.id)}
                className="accent-[var(--color-brand)]"
              />
              <span
                className={`rounded-full px-2 py-0.5 ${taskLabelColorClass[label.color]}`}
              >
                {label.name}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-ink-soft mt-1 text-xs">
          No labels yet. Create one in Manage labels above.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm font-semibold text-red-500">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function WorkspaceLabelManager({
  workspace,
  labels,
}: {
  workspace: string;
  labels: TaskLabel[];
}) {
  const [state, formAction] = useActionState(
    createWorkspaceLabel.bind(null, workspace),
    initialFormState,
  );
  const [pending, startTransition] = useTransition();

  function removeLabel(label: TaskLabel) {
    if (
      !window.confirm(
        `Delete "${label.name}"? It will be removed from all tasks in this workspace.`,
      )
    )
      return;
    startTransition(async () => {
      try {
        const result = await deleteWorkspaceLabel(workspace, label.id);
        if (!result.ok) pushToast(result.error);
      } catch (error) {
        console.error("[WorkspaceLabelManager]", error);
        pushToast("Could not delete the label. Please try again.");
      }
    });
  }

  return (
    <details className="border-line bg-surface mt-6 rounded-xl border p-4">
      <summary className="cursor-pointer font-bold">
        Manage labels <span className="text-ink-soft">({labels.length})</span>
      </summary>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <form action={formAction} className="space-y-3">
          <TextField
            label="New label"
            name="name"
            required
            placeholder="e.g. Bug"
            defaultValue={state.status === "error" ? state.values?.name : undefined}
            error={state.errors?.name}
          />
          <SelectField
            label="Color"
            name="color"
            defaultValue={state.status === "error" ? state.values?.color : "VIOLET"}
            options={[
              { value: "VIOLET", label: "Violet" },
              { value: "BLUE", label: "Blue" },
              { value: "LIME", label: "Lime" },
              { value: "AMBER", label: "Amber" },
              { value: "ROSE", label: "Rose" },
              { value: "SLATE", label: "Slate" },
            ]}
            error={state.errors?.color}
          />
          <FormMessage state={state} />
          <SubmitButton pendingLabel="Creating...">Create label</SubmitButton>
        </form>

        <ul className="flex flex-wrap content-start gap-2">
          {labels.map((label) => (
            <li
              key={label.id}
              className="border-line flex items-center gap-2 rounded-full border px-2 py-1"
            >
              <span
                className={`rounded-full px-2 py-1 text-xs font-bold ${taskLabelColorClass[label.color]}`}
              >
                {label.name}
              </span>
              <button
                type="button"
                disabled={pending}
                aria-label={`Delete ${label.name} label`}
                onClick={() => removeLabel(label)}
                className="text-ink-soft hover:text-red-600 disabled:opacity-50"
              >
                <Icon icon={faTrashCan} className="size-3.5" />
              </button>
            </li>
          ))}
          {labels.length === 0 && (
            <li className="text-ink-soft text-sm">No labels created yet.</li>
          )}
        </ul>
      </div>
    </details>
  );
}
