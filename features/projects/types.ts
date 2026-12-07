// Plain types and labels. No server-only imports, so client components may import this file.

export type ProjectStatus = "PLANNING" | "ACTIVE" | "DONE";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH";
export type LabelColor = "VIOLET" | "BLUE" | "LIME" | "AMBER" | "ROSE" | "SLATE";

export interface TaskLabel {
  id: string;
  name: string;
  color: LabelColor;
}

export const taskLabelColorClass: Record<LabelColor, string> = {
  VIOLET: "bg-brand/15 text-brand",
  BLUE: "bg-sky-100 text-sky-800",
  LIME: "bg-lime text-ink",
  AMBER: "bg-amber text-ink",
  ROSE: "bg-rose-100 text-rose-800",
  SLATE: "bg-slate-200 text-slate-800",
};

export const projectStatusLabel: Record<ProjectStatus, string> = {
  PLANNING: "Planning",
  ACTIVE: "Active",
  DONE: "Done",
};

export const taskStatusLabel: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  REVIEW: "Review",
  DONE: "Done",
};

export const taskPriorityLabel: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const taskStatusOrder: TaskStatus[] = ["TODO", "IN_PROGRESS", "REVIEW", "DONE"];

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  status: ProjectStatus;
  progress: number;
  owner: string;
  due: string | null;
  isPublic: boolean;
  taskCount: number;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string | null;
  due: string | null;
  labels: TaskLabel[];
  dependencies: { id: string; title: string; status: TaskStatus }[];
  /** Position inside its column; drag and drop saves the order through this. */
  position: number;
}

export interface TaskDetails extends TaskItem {
  createdAt: string;
  comments: { id: string; authorName: string; body: string; createdAt: string }[];
  activity: {
    id: string;
    actor: string;
    action: string;
    target: string;
    createdAt: string;
  }[];
}

/** What a task editor needs to prefill its fields. */
export interface TaskEditValues {
  title: string;
  description: string;
  priority: TaskPriority;
  assigneeId: string; // "" = unassigned
  dueDate: string; // yyyy-mm-dd or ""
  labelIds: string[];
  dependencyIds: string[];
}

/** Typed result returned by every mutation Server Action. */
export type ActionResult = { ok: true } | { ok: false; error: string };

/** One entry of the activity log (who, what, when). */
export interface LogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  time: string; // rendered "x min ago", computed per request outside the cache
}

export interface ProjectDetail {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: ProjectStatus;
  isPublic: boolean;
  owner: string;
  due: string | null;
}

export interface ProjectDecision {
  id: string;
  title: string;
  rationale: string;
  authorUserId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectPulse {
  id: string;
  weekStart: string;
  wins: string;
  risks: string;
  focus: string;
  authorUserId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceStats {
  projects: number;
  activeProjects: number;
  openTasks: number;
  overdueTasks: number;
  completionRate: number;
}

export interface ProjectStatsData {
  total: number;
  done: number;
  inProgress: number;
  overdue: number;
  workload: { name: string; tasks: number }[];
}

export interface PublicProject extends ProjectDetail {
  workspaceName: string;
  workspaceSlug: string;
  progress: number;
  tasks: { id: string; title: string; status: TaskStatus }[];
}

export function progressOf(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}
