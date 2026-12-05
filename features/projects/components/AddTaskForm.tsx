"use client";

import { useActionState } from "react";

import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { createTask } from "../actions";
import type { TaskItem, TaskLabel } from "../types";
import { TaskDependencySelect } from "./TaskDependencySelect";
import { TaskLabelCheckboxes } from "./TaskLabels";

interface AddTaskFormProps {
  workspace: string;
  projectSlug: string;
  members: { id: string; name: string }[];
  tasks: TaskItem[];
  labels: TaskLabel[];
}

export function AddTaskForm({
  workspace,
  projectSlug,
  members,
  tasks,
  labels,
}: AddTaskFormProps) {
  const [state, formAction] = useActionState(
    createTask.bind(null, workspace, projectSlug),
    initialFormState,
  );
  const v = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} className="sticker space-y-4 p-5">
      <h3 className="font-display text-xl font-extrabold">Add a task</h3>
      <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <TextField
          label="Title"
          name="title"
          required
          placeholder="Write the launch email"
          defaultValue={v?.title}
          error={state.errors?.title}
        />
        <SelectField
          label="Priority"
          name="priority"
          defaultValue={v?.priority ?? "MEDIUM"}
          options={[
            { value: "LOW", label: "Low" },
            { value: "MEDIUM", label: "Medium" },
            { value: "HIGH", label: "High" },
          ]}
          error={state.errors?.priority}
        />
        <SelectField
          label="Assignee"
          name="assigneeId"
          defaultValue={v?.assigneeId ?? ""}
          options={[
            { value: "", label: "Unassigned" },
            ...members.map((m) => ({ value: m.id, label: m.name })),
          ]}
          error={state.errors?.assigneeId}
        />
        <TextField
          label="Due date"
          name="dueDate"
          type="date"
          defaultValue={v?.dueDate}
          error={state.errors?.dueDate}
        />
      </div>
      <TextAreaField
        label="Description"
        name="description"
        rows={3}
        placeholder="Add context, acceptance criteria, or notes"
        defaultValue={v?.description}
        error={state.errors?.description}
      />
      <TaskLabelCheckboxes
        idPrefix={`new-task-${projectSlug}`}
        labels={labels}
        selectedIds={v?.labelIds?.split(",").filter(Boolean) ?? []}
        error={state.errors?.labelIds}
      />
      <TaskDependencySelect
        tasks={tasks}
        selectedIds={v?.dependencyIds?.split(",").filter(Boolean)}
        error={state.errors?.dependencyIds}
      />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Adding...">Add task</SubmitButton>
    </form>
  );
}
