"use client";

import { useState, useTransition, useOptimistic, useActionState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { SelectField, TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { cn } from "@/lib/cn";
import { initialFormState } from "@/lib/form";

import { deleteTask, moveTasks, setTaskStatus, updateTask } from "../actions";
import {
  taskStatusLabel,
  taskStatusOrder,
  type TaskEditValues,
  type TaskItem,
  type TaskPriority,
} from "../types";

import { pushToast } from "./toast";

const priorityStyle: Record<TaskPriority, string> = {
  HIGH: "bg-amber text-ink",
  MEDIUM: "bg-brand/15 text-brand",
  LOW: "bg-paper text-ink-soft",
};

const moveButton =
  "rounded-md border-2 border-edge px-2 py-0.5 text-xs font-bold transition-colors hover:bg-lime hover:text-ink";

type ColumnId = (typeof taskStatusOrder)[number];
type Columns = Record<ColumnId, TaskItem[]>;

function toColumns(tasks: TaskItem[]): Columns {
  const cols: Columns = { TODO: [], IN_PROGRESS: [], REVIEW: [], DONE: [] };
  for (const t of [...tasks].sort((a, b) => a.position - b.position)) cols[t.status].push(t);
  return cols;
}

function cloneColumns(cols: Columns): Columns {
  return {
    TODO: [...cols.TODO],
    IN_PROGRESS: [...cols.IN_PROGRESS],
    REVIEW: [...cols.REVIEW],
    DONE: [...cols.DONE],
  };
}

/** Which column holds the droppable/sortable element with this id? */
function columnOf(id: string, columns: Columns): ColumnId | null {
  if (id.startsWith("col-")) return id.slice(4) as ColumnId;
  for (const status of taskStatusOrder)
    if (columns[status].some((t) => `task-${t.id}` === id)) return status;
  return null;
}

/**
 * Cross-container collision detection: prefer dropping onto a card under the pointer;
 * when over empty space, drop into the column itself so empty columns still accept cards.
 */
const collisionDetection: CollisionDetection = (args) => {
  const pointer = pointerWithin(args);
  const list = pointer.length > 0 ? pointer : rectIntersection(args);
  const overCard = list.find((c) => String(c.id).startsWith("task-"));
  if (overCard) return [overCard];
  const overColumn = list.find((c) => String(c.id).startsWith("col-"));
  return overColumn ? [overColumn] : list;
};

interface TaskBoardProps {
  tasks: TaskItem[];
  workspace: string;
  projectSlug: string;
  members: { id: string; name: string }[];
}

export function TaskBoard({ tasks, workspace, projectSlug, members }: TaskBoardProps) {
  const [pending, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const serverColumns = toColumns(tasks);

  // Optimistic board: drags update it immediately; a failed Server Action rolls it
  // back to the last server-truth snapshot and shows a toast.
  const [columns, applyMove] = useOptimistic(serverColumns);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const activeTask = activeId
    ? taskStatusOrder.flatMap((s) => columns[s]).find((t) => `task-${t.id}` === activeId)
    : null;

  /** Move a card between columns (or within one) in an optimistic copy. */
  function preview(activeItemId: string, overId: string): Columns | null {
    const from = columnOf(activeItemId, columns);
    const to = columnOf(overId, columns);
    if (!from || !to) return null;
    const moving = columns[from].find((t) => `task-${t.id}` === activeItemId);
    if (!moving) return null;

    const next = cloneColumns(columns);
    if (from !== to) next[from] = next[from].filter((t) => t.id !== moving.id);
    const overIndex = overId.startsWith("task-")
      ? next[to].findIndex((t) => `task-${t.id}` === overId)
      : next[to].length;
    const at = overIndex < 0 ? next[to].length : overIndex;
    next[to] = [...next[to].slice(0, at), moving, ...next[to].slice(at)];
    return next;
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;
    const next = preview(String(active.id), String(over.id));
    if (next) startTransition(() => applyMove(next));
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);

    let final = columns;
    if (over) {
      const activeItemId = String(active.id);
      const overId = String(over.id);
      const col = columnOf(activeItemId, columns);
      const overCol = columnOf(overId, columns);
      // Same-column reorder on top of the cross-column preview.
      if (col && overCol && col === overCol && activeItemId !== overId && overId.startsWith("task-")) {
        const ids = columns[col].map((t) => `task-${t.id}`);
        const oldIndex = ids.indexOf(activeItemId);
        const newIndex = ids.indexOf(overId);
        if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
          final = cloneColumns(columns);
          final[col] = arrayMove(final[col], oldIndex, newIndex);
          startTransition(() => applyMove(final));
        }
      }
    }

    // Persist only the columns whose order actually changed.
    const moves = taskStatusOrder
      .map((status) => ({ status, ids: final[status].map((t) => t.id) }))
      .filter((m) => m.ids.join(",") !== serverColumns[m.status].map((t) => t.id).join(","));
    if (moves.length === 0) return;

    startTransition(async () => {
      const result = await moveTasks(workspace, projectSlug, JSON.stringify(moves));
      if (!result.ok) {
        // Failed action -> revert the UI to the server truth + toast.
        startTransition(() => applyMove(cloneColumns(serverColumns)));
        pushToast(result.error);
      }
    });
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        startTransition(() => applyMove(cloneColumns(serverColumns)));
      }}
    >
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {taskStatusOrder.map((status) => (
          <BoardColumn
            key={status}
            status={status}
            items={columns[status]}
            pending={pending}
            workspace={workspace}
            projectSlug={projectSlug}
            members={members}
          />
        ))}
      </div>
      <DragOverlay>{activeTask ? <TaskCardView task={activeTask} dragging /> : null}</DragOverlay>
    </DndContext>
  );
}

// ------------------------------------------------------------------ column

interface BoardColumnProps {
  status: ColumnId;
  items: TaskItem[];
  pending: boolean;
  workspace: string;
  projectSlug: string;
  members: { id: string; name: string }[];
}

function BoardColumn({ status, items, pending, workspace, projectSlug, members }: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${status}` });

  return (
    <SortableContext items={items.map((t) => `task-${t.id}`)} strategy={verticalListSortingStrategy}>
      <section
        aria-label={`${taskStatusLabel[status]} column`}
        ref={setNodeRef}
        className={cn(
          "border-edge bg-surface/60 rounded-2xl border-2 p-3 transition-colors",
          isOver && "border-brand bg-brand/5",
        )}
      >
        <h3 className="text-ink-soft mb-3 flex items-center justify-between gap-2 px-1 text-xs font-bold tracking-widest uppercase">
          {taskStatusLabel[status]}
          <span className="bg-lime text-ink rounded-full px-2 py-0.5 text-[11px]">{items.length}</span>
          {pending && (
            <span aria-hidden="true" className="text-ink-soft animate-pulse text-[10px] font-bold normal-case">
              saving…
            </span>
          )}
        </h3>
        <ul className="space-y-3">
          {items.map((t) => (
            <SortableTask key={t.id} task={t} workspace={workspace} projectSlug={projectSlug} members={members} />
          ))}
          {items.length === 0 && (
            <li className="text-ink-soft border-edge rounded-lg border-2 border-dashed px-2 py-4 text-center text-xs">
              Nothing here — drop a card.
            </li>
          )}
        </ul>
      </section>
    </SortableContext>
  );
}

// ------------------------------------------------------------------ card

interface SortableTaskProps {
  task: TaskItem;
  workspace: string;
  projectSlug: string;
  members: { id: string; name: string }[];
}

function SortableTask({ task, workspace, projectSlug, members }: SortableTaskProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : undefined,
  };

  const index = taskStatusOrder.indexOf(task.status);
  const prev = taskStatusOrder[index - 1];
  const next = taskStatusOrder[index + 1];

  const move = (target: ColumnId) =>
    void setTaskStatus(workspace, projectSlug, task.id, target).catch(() =>
      pushToast("Could not move the task."),
    );

  return (
    <li ref={setNodeRef} style={style} className="list-none">
      <div className="border-edge bg-surface rounded-xl border-2">
        {/* Drag handle keeps the rest of the card interactive (edit / delete). */}
        <button
          type="button"
          aria-label={`Drag ${task.title}`}
          className="text-ink-soft hover:text-ink flex w-full cursor-grab touch-none items-center gap-2 rounded-t-xl px-3 pt-2 pb-1 text-left text-[10px] font-bold uppercase active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <span aria-hidden="true">⠿ drag</span>
        </button>
        <TaskCardView task={task} />
        <div className="border-line flex items-center gap-1.5 border-t-2 px-3 py-2">
          {prev && (
            <form action={() => move(prev)}>
              <button type="submit" className={moveButton} aria-label={`Move to ${taskStatusLabel[prev]}`}>
                ←
              </button>
            </form>
          )}
          {next && (
            <form action={() => move(next)}>
              <button type="submit" className={moveButton} aria-label={`Move to ${taskStatusLabel[next]}`}>
                →
              </button>
            </form>
          )}
          <details className="group relative ml-auto">
            <summary className={cn(moveButton, "list-none cursor-pointer")} aria-label={`Edit ${task.title}`}>
              ✎
            </summary>
            <EditTaskDialog task={task} workspace={workspace} projectSlug={projectSlug} members={members} />
          </details>
          <form
            className="ml-1"
            action={async () => {
              const result = await deleteTask(workspace, projectSlug, task.id);
              if (!result.ok) pushToast(result.error);
            }}
          >
            <button type="submit" className={moveButton} aria-label={`Delete ${task.title}`}>
              ✕
            </button>
          </form>
        </div>
      </div>
    </li>
  );
}

function TaskCardView({ task, dragging }: { task: TaskItem; dragging?: boolean }) {
  return (
    <div
      className={cn(
        "px-3 py-2",
        dragging &&
          "border-edge bg-surface rotate-1 rounded-xl border-2 shadow-[6px_6px_0_0_var(--color-edge)]",
      )}
    >
      <p className="text-sm leading-snug font-semibold">{task.title}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span
          className={cn(
            "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
            priorityStyle[task.priority],
          )}
        >
          {task.priority.toLowerCase()}
        </span>
        <span className="text-ink-soft text-[11px]">{task.due ?? "No date"}</span>
      </div>
      <p className="text-ink-soft mt-2 text-xs font-medium">{task.assignee ?? "Unassigned"}</p>
    </div>
  );
}

// ------------------------------------------------------------------ edit dialog

interface EditTaskDialogProps {
  task: TaskItem;
  workspace: string;
  projectSlug: string;
  members: { id: string; name: string }[];
}

/** Best-effort prefill: match the assignee by name (the board data carries names). */
function editValuesOf(task: TaskItem, members: { id: string; name: string }[]): TaskEditValues {
  const assignee = members.find((m) => m.name === task.assignee);
  return {
    title: task.title,
    priority: task.priority,
    assigneeId: assignee?.id ?? "",
    dueDate: task.due ?? "",
  };
}

function EditTaskDialog({ task, workspace, projectSlug, members }: EditTaskDialogProps) {
  const initial = editValuesOf(task, members);
  const [state, formAction] = useActionState(
    updateTask.bind(null, workspace, projectSlug),
    initialFormState,
  );
  const v = state.status === "error" ? state.values : undefined;

  return (
    <form
      action={formAction}
      className="border-edge bg-surface absolute right-0 z-20 mt-2 w-72 rounded-xl border-2 p-4 shadow-[5px_5px_0_0_var(--color-edge)]"
    >
      <input type="hidden" name="taskId" value={task.id} />
      <p className="font-display mb-3 text-sm font-extrabold">Edit task</p>
      <TextField label="Title" name="title" required defaultValue={v?.title ?? initial.title} error={state.errors?.title} />
      <div className="mt-3">
        <SelectField
          label="Priority"
          name="priority"
          defaultValue={v?.priority ?? initial.priority}
          options={[
            { value: "LOW", label: "Low" },
            { value: "MEDIUM", label: "Medium" },
            { value: "HIGH", label: "High" },
          ]}
          error={state.errors?.priority}
        />
      </div>
      <div className="mt-3">
        <SelectField
          label="Assignee"
          name="assigneeId"
          defaultValue={v?.assigneeId ?? initial.assigneeId}
          options={[{ value: "", label: "Unassigned" }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
          error={state.errors?.assigneeId}
        />
      </div>
      <div className="mt-3">
        <TextField label="Due date" name="dueDate" type="date" defaultValue={v?.dueDate ?? initial.dueDate} error={state.errors?.dueDate} />
      </div>
      <FormMessage state={state} />
      <div className="mt-3">
        <SubmitButton pendingLabel="Saving...">Save</SubmitButton>
      </div>
    </form>
  );
}
