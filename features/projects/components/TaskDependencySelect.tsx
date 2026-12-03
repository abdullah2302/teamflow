import type { TaskItem } from "../types";

interface TaskDependencySelectProps {
  tasks: TaskItem[];
  selectedIds?: string[];
  excludeTaskId?: string;
  error?: string;
}

export function TaskDependencySelect({
  tasks,
  selectedIds = [],
  excludeTaskId,
  error,
}: TaskDependencySelectProps) {
  const options = tasks.filter((task) => task.id !== excludeTaskId);

  return (
    <fieldset className="block">
      <legend className="text-ink-soft mb-1 text-xs font-bold">Depends on</legend>
      <div className="border-edge bg-paper max-h-36 space-y-1 overflow-y-auto rounded-lg border-2 p-2">
        {options.length === 0 ? (
          <p className="text-ink-soft px-1 py-2 text-xs">No other tasks to select.</p>
        ) : (
          options.map((task) => (
            <label
              key={task.id}
              className="hover:bg-lime/40 flex cursor-pointer items-start gap-2 rounded-md px-1 py-1.5 text-xs"
            >
              <input
                type="checkbox"
                name="dependencyIds"
                value={task.id}
                defaultChecked={selectedIds.includes(task.id)}
                className="accent-brand mt-0.5"
              />
              <span>
                {task.title}{" "}
                <span className="text-ink-soft">
                  ({task.status.toLowerCase().replace("_", " ")})
                </span>
              </span>
            </label>
          ))
        )}
      </div>
      <p className="text-ink-soft mt-1 text-xs">
        Select tasks that must finish first. Dependencies warn but do not prevent
        completion.
      </p>
      {error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
