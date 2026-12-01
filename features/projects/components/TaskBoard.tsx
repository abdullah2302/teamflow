import { cn } from "@/lib/cn";

import { deleteTask, setTaskStatus } from "../actions";
import {
  taskStatusLabel,
  taskStatusOrder,
  type TaskItem,
  type TaskPriority,
} from "../types";

const priorityStyle: Record<TaskPriority, string> = {
  HIGH: "bg-amber text-ink",
  MEDIUM: "bg-brand/15 text-brand",
  LOW: "bg-paper text-ink-soft",
};

const moveButton =
  "rounded-md border-2 border-edge px-2 py-0.5 text-xs font-bold transition-colors hover:bg-lime hover:text-ink";

interface TaskBoardProps {
  tasks: TaskItem[];
  workspace: string;
  projectSlug: string;
}

export function TaskBoard({ tasks, workspace, projectSlug }: TaskBoardProps) {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
      {taskStatusOrder.map((status, index) => {
        const column = tasks.filter((t) => t.status === status);
        const prev = taskStatusOrder[index - 1];
        const next = taskStatusOrder[index + 1];

        return (
          <section
            key={status}
            className="border-edge bg-surface/60 rounded-2xl border-2 p-3"
          >
            <h3 className="text-ink-soft mb-3 flex items-center justify-between px-1 text-xs font-bold tracking-widest uppercase">
              {taskStatusLabel[status]}
              <span className="bg-lime text-ink rounded-full px-2 py-0.5 text-[11px]">
                {column.length}
              </span>
            </h3>
            <ul className="space-y-3">
              {column.map((t) => (
                <li key={t.id} className="border-edge bg-surface rounded-xl border-2 p-3">
                  <p className="text-sm leading-snug font-semibold">{t.title}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                        priorityStyle[t.priority],
                      )}
                    >
                      {t.priority.toLowerCase()}
                    </span>
                    <span className="text-ink-soft text-[11px]">
                      {t.due ?? "No date"}
                    </span>
                  </div>
                  <p className="text-ink-soft mt-2 text-xs font-medium">
                    {t.assignee ?? "Unassigned"}
                  </p>

                  {/* Plain forms bound to Server Actions: they work even before JavaScript loads. */}
                  <div className="border-line mt-3 flex items-center gap-1.5 border-t-2 pt-2">
                    {prev && (
                      <form
                        action={setTaskStatus.bind(
                          null,
                          workspace,
                          projectSlug,
                          t.id,
                          prev,
                        )}
                      >
                        <button
                          type="submit"
                          className={moveButton}
                          aria-label={`Move to ${taskStatusLabel[prev]}`}
                        >
                          ←
                        </button>
                      </form>
                    )}
                    {next && (
                      <form
                        action={setTaskStatus.bind(
                          null,
                          workspace,
                          projectSlug,
                          t.id,
                          next,
                        )}
                      >
                        <button
                          type="submit"
                          className={moveButton}
                          aria-label={`Move to ${taskStatusLabel[next]}`}
                        >
                          →
                        </button>
                      </form>
                    )}
                    <form
                      className="ml-auto"
                      action={deleteTask.bind(null, workspace, projectSlug, t.id)}
                    >
                      <button
                        type="submit"
                        className={moveButton}
                        aria-label="Delete task"
                      >
                        ✕
                      </button>
                    </form>
                  </div>
                </li>
              ))}
              {column.length === 0 && (
                <li className="text-ink-soft px-1 py-3 text-xs">Nothing here.</li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
