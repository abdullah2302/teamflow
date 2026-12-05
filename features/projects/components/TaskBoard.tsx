"use client";

import {
  useCallback,
  useState,
  useTransition,
  useOptimistic,
  useActionState,
} from "react";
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
import {
  faArrowLeft,
  faArrowRight,
  faCircleInfo,
  faGripVertical,
  faPen,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";

import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { Icon } from "@/features/icons/Icon";
import { cn } from "@/lib/cn";
import { initialFormState } from "@/lib/form";
import { fieldClass } from "@/lib/ui";

import { deleteTask, moveTasks, setTaskStatus, updateTask } from "../actions";
import { emptyTaskFilters, filterTasks, type TaskFilters } from "../task-filters";
import { TaskDependencySelect } from "./TaskDependencySelect";
import { TaskDetailPanel } from "./TaskDetailPanel";
import { TaskLabelCheckboxes } from "./TaskLabels";
import {
  taskLabelColorClass,
  taskStatusLabel,
  taskStatusOrder,
  type TaskEditValues,
  type TaskItem,
  type TaskLabel,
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
  for (const t of [...tasks].sort((a, b) => a.position - b.position))
    cols[t.status].push(t);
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
  labels: TaskLabel[];
}

export function TaskBoard({
  tasks,
  workspace,
  projectSlug,
  members,
  labels,
}: TaskBoardProps) {
  const [pending, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [filters, setFilters] = useState<TaskFilters>(emptyTaskFilters);
  const closeTaskDetails = useCallback(() => setSelectedTaskId(null), []);
  const serverColumns = toColumns(tasks);

  // Optimistic board: drags update it immediately; a failed Server Action rolls it
  // back to the last server-truth snapshot and shows a toast.
  const [columns, applyMove] = useOptimistic(serverColumns);
  const matchingTasks = filterTasks(
    taskStatusOrder.flatMap((status) => columns[status]),
    filters,
  );
  const matchingTaskIds = new Set(matchingTasks.map((task) => task.id));
  const filtersActive = Object.values(filters).some(Boolean);
  const assignees = [
    ...new Set(
      tasks.map((task) => task.assignee).filter((name): name is string => !!name),
    ),
  ].sort((a, b) => a.localeCompare(b));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const activeTask = activeId
    ? taskStatusOrder.flatMap((s) => columns[s]).find((t) => `task-${t.id}` === activeId)
    : null;

  /** Preview cross-column moves; same-column reordering is committed on drag end. */
  function preview(activeItemId: string, overId: string): Columns | null {
    const from = columnOf(activeItemId, columns);
    const to = columnOf(overId, columns);
    if (!from || !to) return null;
    const moving = columns[from].find((t) => `task-${t.id}` === activeItemId);
    if (!moving) return null;

    const next = cloneColumns(columns);
    if (from === to) {
      if (!overId.startsWith("task-") || activeItemId === overId) return null;
      const oldIndex = next[from].findIndex((t) => `task-${t.id}` === activeItemId);
      const newIndex = next[to].findIndex((t) => `task-${t.id}` === overId);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return null;
      next[from] = arrayMove(next[from], oldIndex, newIndex);
      return next;
    }

    next[from] = next[from].filter((t) => t.id !== moving.id);
    next[to] = next[to].filter((t) => t.id !== moving.id);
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
      const origin = columnOf(activeItemId, serverColumns);
      const overCol = columnOf(overId, columns) ?? columnOf(overId, serverColumns);
      if (
        origin &&
        overCol &&
        origin === overCol &&
        activeItemId !== overId &&
        overId.startsWith("task-")
      ) {
        const ids = serverColumns[origin].map((t) => `task-${t.id}`);
        const oldIndex = ids.indexOf(activeItemId);
        const newIndex = ids.indexOf(overId);
        if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
          final = cloneColumns(serverColumns);
          final[origin] = arrayMove(serverColumns[origin], oldIndex, newIndex);
          startTransition(() => applyMove(final));
        }
      } else {
        const next = preview(activeItemId, overId);
        if (next) {
          final = next;
          startTransition(() => applyMove(final));
        }
      }
    }

    // Persist only the columns whose order actually changed.
    const moves = taskStatusOrder
      .map((status) => ({ status, ids: final[status].map((t) => t.id) }))
      .filter(
        (m) => m.ids.join(",") !== serverColumns[m.status].map((t) => t.id).join(","),
      );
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
      sensors={filtersActive ? [] : sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        startTransition(() => applyMove(cloneColumns(serverColumns)));
      }}
    >
      <div
        role="search"
        aria-label={`Filter ${projectSlug} tasks`}
        className="border-line bg-surface mb-5 grid gap-3 rounded-xl border p-4 sm:grid-cols-2 xl:grid-cols-6"
      >
        <div>
          <label htmlFor={`task-search-${projectSlug}`} className="text-sm font-bold">
            Search tasks
          </label>
          <input
            id={`task-search-${projectSlug}`}
            type="search"
            value={filters.query}
            onChange={(event) =>
              setFilters((current) => ({ ...current, query: event.target.value }))
            }
            placeholder="Title, description, assignee"
            className={fieldClass}
          />
        </div>
        <FilterSelect
          id={`task-status-${projectSlug}`}
          label="Status"
          value={filters.status}
          onChange={(value) =>
            setFilters((current) => ({
              ...current,
              status: value as TaskFilters["status"],
            }))
          }
          options={[
            { value: "", label: "All statuses" },
            ...taskStatusOrder.map((status) => ({
              value: status,
              label: taskStatusLabel[status],
            })),
          ]}
        />
        <FilterSelect
          id={`task-priority-${projectSlug}`}
          label="Priority"
          value={filters.priority}
          onChange={(value) =>
            setFilters((current) => ({
              ...current,
              priority: value as TaskFilters["priority"],
            }))
          }
          options={[
            { value: "", label: "All priorities" },
            { value: "HIGH", label: "High" },
            { value: "MEDIUM", label: "Medium" },
            { value: "LOW", label: "Low" },
          ]}
        />
        <FilterSelect
          id={`task-assignee-${projectSlug}`}
          label="Assignee"
          value={filters.assignee}
          onChange={(value) => setFilters((current) => ({ ...current, assignee: value }))}
          options={[
            { value: "", label: "Anyone" },
            { value: "__unassigned__", label: "Unassigned" },
            ...assignees.map((assignee) => ({
              value: assignee,
              label: assignee,
            })),
          ]}
        />
        <FilterSelect
          id={`task-due-${projectSlug}`}
          label="Due date"
          value={filters.due}
          onChange={(value) =>
            setFilters((current) => ({
              ...current,
              due: value as TaskFilters["due"],
            }))
          }
          options={[
            { value: "", label: "Any date" },
            { value: "OVERDUE", label: "Overdue" },
            { value: "NO_DATE", label: "No due date" },
          ]}
        />
        <FilterSelect
          id={`task-label-${projectSlug}`}
          label="Label"
          value={filters.labelId}
          onChange={(value) => setFilters((current) => ({ ...current, labelId: value }))}
          options={[
            { value: "", label: "All labels" },
            ...labels.map((label) => ({ value: label.id, label: label.name })),
          ]}
        />
        {filtersActive && (
          <button
            type="button"
            onClick={() => setFilters(emptyTaskFilters)}
            className="text-brand w-fit text-sm font-bold hover:underline sm:col-span-2 xl:col-span-6"
          >
            Clear filters · {matchingTasks.length} matching
          </button>
        )}
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {taskStatusOrder.map((status) => (
          <BoardColumn
            key={status}
            status={status}
            items={columns[status].filter((task) => matchingTaskIds.has(task.id))}
            pending={pending}
            workspace={workspace}
            projectSlug={projectSlug}
            members={members}
            allTasks={tasks}
            allowDrag={!filtersActive}
            filtersActive={filtersActive}
            onOpenDetails={setSelectedTaskId}
            labelOptions={labels}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask ? <TaskCardView task={activeTask} dragging /> : null}
      </DragOverlay>
      {selectedTaskId && (
        <TaskDetailPanel
          key={selectedTaskId}
          workspace={workspace}
          projectSlug={projectSlug}
          taskId={selectedTaskId}
          onClose={closeTaskDetails}
        />
      )}
    </DndContext>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClass}
      >
        {options.map((option) => (
          <option key={`${id}-${option.value}`} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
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
  allTasks: TaskItem[];
  allowDrag: boolean;
  filtersActive: boolean;
  onOpenDetails: (taskId: string) => void;
  labelOptions: TaskLabel[];
}

function BoardColumn({
  status,
  items,
  pending,
  workspace,
  projectSlug,
  members,
  allTasks,
  allowDrag,
  filtersActive,
  onOpenDetails,
  labelOptions,
}: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${status}` });

  return (
    <SortableContext
      items={items.map((t) => `task-${t.id}`)}
      strategy={verticalListSortingStrategy}
    >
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
          <span className="bg-lime text-ink rounded-full px-2 py-0.5 text-[11px]">
            {items.length}
          </span>
          {pending && (
            <span
              aria-hidden="true"
              className="text-ink-soft animate-pulse text-[10px] font-bold normal-case"
            >
              saving…
            </span>
          )}
        </h3>
        <ul className="space-y-3">
          {items.map((t) => (
            <SortableTask
              key={t.id}
              task={t}
              workspace={workspace}
              projectSlug={projectSlug}
              members={members}
              allTasks={allTasks}
              allowDrag={allowDrag}
              onOpenDetails={onOpenDetails}
              labelOptions={labelOptions}
            />
          ))}
          {items.length === 0 && (
            <li className="text-ink-soft border-edge rounded-lg border-2 border-dashed px-2 py-4 text-center text-xs">
              {filtersActive ? "No matching tasks." : "Nothing here — drop a card."}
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
  allTasks: TaskItem[];
  allowDrag: boolean;
  onOpenDetails: (taskId: string) => void;
  labelOptions: TaskLabel[];
}

function SortableTask({
  task,
  workspace,
  projectSlug,
  members,
  allTasks,
  allowDrag,
  onOpenDetails,
  labelOptions,
}: SortableTaskProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: `task-${task.id}`,
      disabled: !allowDrag,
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
          disabled={!allowDrag}
          className={cn(
            "text-ink-soft hover:text-ink flex w-full items-center gap-2 rounded-t-xl px-3 pt-2 pb-1 text-left text-[10px] font-bold uppercase",
            allowDrag && "cursor-grab touch-none active:cursor-grabbing",
            !allowDrag && "cursor-not-allowed opacity-50",
          )}
          {...attributes}
          {...listeners}
        >
          <span aria-hidden="true" className="flex items-center gap-1">
            <Icon icon={faGripVertical} className="size-3.5" />
            drag
          </span>
        </button>
        <TaskCardView task={task} />
        <div className="border-line flex items-center gap-1.5 border-t-2 px-3 py-2">
          <button
            type="button"
            className={moveButton}
            aria-label={`View details for ${task.title}`}
            onClick={() => onOpenDetails(task.id)}
          >
            <Icon icon={faCircleInfo} className="size-3.5" />
          </button>
          {prev && (
            <form action={() => move(prev)}>
              <button
                type="submit"
                className={moveButton}
                aria-label={`Move to ${taskStatusLabel[prev]}`}
              >
                <Icon icon={faArrowLeft} className="size-3.5" />
              </button>
            </form>
          )}
          {next && (
            <form action={() => move(next)}>
              <button
                type="submit"
                className={moveButton}
                aria-label={`Move to ${taskStatusLabel[next]}`}
              >
                <Icon icon={faArrowRight} className="size-3.5" />
              </button>
            </form>
          )}
          <details className="group relative ml-auto">
            <summary
              className={cn(moveButton, "cursor-pointer list-none")}
              aria-label={`Edit ${task.title}`}
            >
              <Icon icon={faPen} className="size-3.5" />
            </summary>
            <EditTaskDialog
              task={task}
              workspace={workspace}
              projectSlug={projectSlug}
              members={members}
              tasks={allTasks}
              labelOptions={labelOptions}
            />
          </details>
          <form
            className="ml-1"
            action={async () => {
              const result = await deleteTask(workspace, projectSlug, task.id);
              if (!result.ok) pushToast(result.error);
            }}
          >
            <button
              type="submit"
              className={moveButton}
              aria-label={`Delete ${task.title}`}
            >
              <Icon icon={faTrashCan} className="size-3.5" />
            </button>
          </form>
        </div>
      </div>
    </li>
  );
}

function TaskCardView({ task, dragging }: { task: TaskItem; dragging?: boolean }) {
  const dependencies = task.dependencies ?? [];
  const blockers = dependencies.filter((dependency) => dependency.status !== "DONE");
  return (
    <div
      className={cn(
        "px-3 py-2",
        dragging && "border-edge bg-surface rounded-xl border shadow-lg",
      )}
    >
      <p className="text-sm leading-snug font-semibold">{task.title}</p>
      {task.labels.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <li
              key={label.id}
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${taskLabelColorClass[label.color]}`}
            >
              {label.name}
            </li>
          ))}
        </ul>
      )}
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
      <p className="text-ink-soft mt-2 text-xs font-medium">
        {task.assignee ?? "Unassigned"}
      </p>
      {dependencies.length > 0 && (
        <p
          className={cn(
            "mt-2 text-xs",
            blockers.length > 0 && "font-semibold text-amber-800",
          )}
        >
          {blockers.length > 0
            ? `Blocked by: ${blockers.map((dependency) => dependency.title).join(", ")}`
            : `Depends on ${dependencies.length} completed task${dependencies.length === 1 ? "" : "s"}`}
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ edit dialog

interface EditTaskDialogProps {
  task: TaskItem;
  workspace: string;
  projectSlug: string;
  members: { id: string; name: string }[];
  tasks: TaskItem[];
  labelOptions: TaskLabel[];
}

/** Best-effort prefill: match the assignee by name (the board data carries names). */
function editValuesOf(
  task: TaskItem,
  members: { id: string; name: string }[],
): TaskEditValues {
  const assignee = members.find((m) => m.name === task.assignee);
  return {
    title: task.title,
    description: task.description,
    priority: task.priority,
    assigneeId: assignee?.id ?? "",
    dueDate: task.due ?? "",
    labelIds: task.labels.map((label) => label.id),
    dependencyIds: (task.dependencies ?? []).map((dependency) => dependency.id),
  };
}

function EditTaskDialog({
  task,
  workspace,
  projectSlug,
  members,
  tasks,
  labelOptions,
}: EditTaskDialogProps) {
  const initial = editValuesOf(task, members);
  const [state, formAction] = useActionState(
    updateTask.bind(null, workspace, projectSlug),
    initialFormState,
  );
  const v = state.status === "error" ? state.values : undefined;

  return (
    <form
      action={formAction}
      className="border-edge bg-surface absolute right-0 z-20 mt-2 w-72 rounded-xl border p-4 shadow-lg"
    >
      <input type="hidden" name="taskId" value={task.id} />
      <p className="font-display mb-3 text-sm font-extrabold">Edit task</p>
      <TextField
        label="Title"
        name="title"
        required
        defaultValue={v?.title ?? initial.title}
        error={state.errors?.title}
      />
      <div className="mt-3">
        <TextAreaField
          label="Description"
          name="description"
          rows={3}
          defaultValue={v?.description ?? initial.description}
          error={state.errors?.description}
        />
      </div>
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
          options={[
            { value: "", label: "Unassigned" },
            ...members.map((m) => ({ value: m.id, label: m.name })),
          ]}
          error={state.errors?.assigneeId}
        />
      </div>
      <div className="mt-3">
        <TextField
          label="Due date"
          name="dueDate"
          type="date"
          defaultValue={v?.dueDate ?? initial.dueDate}
          error={state.errors?.dueDate}
        />
      </div>
      <div className="mt-3">
        <TaskLabelCheckboxes
          idPrefix={`edit-task-${task.id}`}
          labels={labelOptions}
          selectedIds={v?.labelIds?.split(",").filter(Boolean) ?? initial.labelIds}
          error={state.errors?.labelIds}
        />
      </div>
      <div className="mt-3">
        <TaskDependencySelect
          tasks={tasks}
          selectedIds={
            v?.dependencyIds?.split(",").filter(Boolean) ?? initial.dependencyIds
          }
          excludeTaskId={task.id}
          error={state.errors?.dependencyIds}
        />
      </div>
      <FormMessage state={state} />
      <div className="mt-3">
        <SubmitButton pendingLabel="Saving...">Save</SubmitButton>
      </div>
    </form>
  );
}
