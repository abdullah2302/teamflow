import type { TaskItem, TaskPriority, TaskStatus } from "./types";

export interface TaskFilters {
  query: string;
  status: TaskStatus | "";
  priority: TaskPriority | "";
  assignee: string;
  labelId: string;
  due: "" | "OVERDUE" | "NO_DATE";
}

export const emptyTaskFilters: TaskFilters = {
  query: "",
  status: "",
  priority: "",
  assignee: "",
  labelId: "",
  due: "",
};

export function filterTasks(
  tasks: TaskItem[],
  filters: TaskFilters,
  today = new Date().toISOString().slice(0, 10),
): TaskItem[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return tasks.filter((task) => {
    if (
      query &&
      !`${task.title} ${task.description} ${task.assignee ?? ""}`
        .toLocaleLowerCase()
        .includes(query)
    )
      return false;
    if (filters.status && task.status !== filters.status) return false;
    if (filters.priority && task.priority !== filters.priority) return false;
    if (
      filters.assignee &&
      filters.assignee !== "__unassigned__" &&
      task.assignee !== filters.assignee
    )
      return false;
    if (filters.assignee === "__unassigned__" && task.assignee !== null) return false;
    if (filters.labelId && !task.labels.some((label) => label.id === filters.labelId))
      return false;
    if (filters.due === "NO_DATE" && task.due !== null) return false;
    if (
      filters.due === "OVERDUE" &&
      (!task.due || task.due >= today || task.status === "DONE")
    )
      return false;
    return true;
  });
}
