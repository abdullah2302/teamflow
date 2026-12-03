import type { ProjectDetail, TaskItem } from "./types";

const actionLanguage =
  /\b(action item|follow up|need to|should|must|will|assign|build|check|confirm|contact|create|deliver|design|document|fix|investigate|prepare|review|schedule|send|test|update)\b/i;
const maximumTasksToCompare = 200;

const ignoredWords = new Set([
  "about",
  "after",
  "also",
  "and",
  "are",
  "for",
  "from",
  "have",
  "into",
  "our",
  "that",
  "the",
  "their",
  "then",
  "this",
  "with",
]);

function words(value: string): Set<string> {
  return new Set(
    (value.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
      (word) => word.length > 2 && !ignoredWords.has(word),
    ),
  );
}

function normalized(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isOverdue(task: TaskItem, now: Date): boolean {
  return task.due !== null && task.due < now.toISOString().slice(0, 10);
}

export function extractActionItems(notes: string): string[] {
  const candidates = notes
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*•\d.)\s]+/, ""))
    .map((line) => line.replace(/^[A-Za-z][A-Za-z0-9 _-]{0,24}:\s*/, "").trim())
    .filter((line) => line.length >= 8 && actionLanguage.test(line))
    .map((line) => line.slice(0, 120));

  return [
    ...new Map(candidates.map((title) => [normalized(title), title])).values(),
  ].slice(0, 20);
}

export interface DuplicateTaskPair {
  first: TaskItem;
  second: TaskItem;
}

export function findPossibleDuplicateTasks(tasks: TaskItem[]): DuplicateTaskPair[] {
  const pairs: { pair: DuplicateTaskPair; score: number }[] = [];
  const comparableTasks = tasks.slice(0, maximumTasksToCompare);
  for (let firstIndex = 0; firstIndex < comparableTasks.length; firstIndex += 1) {
    const first = comparableTasks[firstIndex];
    if (!first) continue;
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < comparableTasks.length;
      secondIndex += 1
    ) {
      const second = comparableTasks[secondIndex];
      if (!second) continue;

      const firstText = normalized(first.title);
      const secondText = normalized(second.title);
      if (firstText === secondText) {
        pairs.push({ pair: { first, second }, score: 1 });
        continue;
      }

      const firstWords = words(first.title);
      const secondWords = words(second.title);
      const shared = [...firstWords].filter((word) => secondWords.has(word)).length;
      const union = new Set([...firstWords, ...secondWords]).size;
      const score = union === 0 ? 0 : shared / union;
      if (shared >= 2 && score >= 0.55) pairs.push({ pair: { first, second }, score });
    }
  }
  return pairs
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ pair }) => pair);
}

export function findScopeReviewTasks(
  project: ProjectDetail,
  tasks: TaskItem[],
): TaskItem[] {
  const scopeWords = words(`${project.name} ${project.description}`);
  if (scopeWords.size < 3) return [];

  return tasks.filter((task) => {
    if (task.status === "DONE") return false;
    const titleWords = words(task.title);
    if (titleWords.size < 3) return false;
    const shared = [...titleWords].filter((word) => scopeWords.has(word)).length;
    return shared / titleWords.size < 0.2;
  });
}

export interface TaskTriageSuggestion {
  task: TaskItem;
  priority: "HIGH" | "MEDIUM" | null;
  owner: string | null;
}

export function suggestTaskTriage(
  tasks: TaskItem[],
  members: { name: string; joined: boolean; openTasks: number }[],
  now = new Date(),
): TaskTriageSuggestion[] {
  const availableMembers = members
    .filter((member) => member.joined)
    .sort((a, b) => a.openTasks - b.openTasks || a.name.localeCompare(b.name));
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const today = now.toISOString().slice(0, 10);
  const todayTimestamp = Date.parse(`${today}T00:00:00Z`);

  return tasks
    .filter((task) => task.status !== "DONE")
    .map((task) => {
      let priority: TaskTriageSuggestion["priority"] = null;
      if (task.due) {
        const dueTimestamp = Date.parse(`${task.due}T00:00:00Z`);
        const daysUntilDue = Math.round(
          (dueTimestamp - todayTimestamp) / millisecondsPerDay,
        );
        if (daysUntilDue <= 2) priority = "HIGH";
        else if (daysUntilDue <= 7) priority = "MEDIUM";
      }
      const recommendedPriority =
        priority &&
        task.priority !== "HIGH" &&
        (priority === "HIGH" || task.priority === "LOW")
          ? priority
          : null;
      const owner =
        task.assignee === null && availableMembers.length > 0
          ? (availableMembers[0]?.name ?? null)
          : null;
      return { task, priority: recommendedPriority, owner };
    })
    .filter((suggestion) => suggestion.priority !== null || suggestion.owner !== null)
    .slice(0, 8);
}

export function buildHandoffBrief(
  project: ProjectDetail,
  tasks: TaskItem[],
  now = new Date(),
): string {
  const done = tasks.filter((task) => task.status === "DONE").length;
  const open = tasks.length - done;
  const overdue = tasks.filter((task) => task.status !== "DONE" && isOverdue(task, now));
  const nextTasks = tasks
    .filter((task) => task.status !== "DONE")
    .sort((a, b) => (a.due ?? "9999-12-31").localeCompare(b.due ?? "9999-12-31"))
    .slice(0, 3);

  return [
    `${project.name} is ${project.status.toLowerCase()} and ${tasks.length ? Math.round((done / tasks.length) * 100) : 0}% complete (${done} done, ${open} open).`,
    `Owner: ${project.owner}. Due: ${project.due ?? "not set"}.`,
    overdue.length
      ? `Overdue: ${overdue
          .slice(0, 3)
          .map((task) => task.title)
          .join("; ")}.`
      : "No overdue open tasks.",
    nextTasks.length
      ? `Next open tasks: ${nextTasks.map((task) => task.title).join("; ")}.`
      : "No open tasks remain.",
  ].join("\n");
}

export function buildRetrospective(tasks: TaskItem[], now = new Date()): string {
  const counts = {
    TODO: tasks.filter((task) => task.status === "TODO").length,
    IN_PROGRESS: tasks.filter((task) => task.status === "IN_PROGRESS").length,
    REVIEW: tasks.filter((task) => task.status === "REVIEW").length,
    DONE: tasks.filter((task) => task.status === "DONE").length,
  };
  const overdue = tasks.filter(
    (task) => task.status !== "DONE" && isOverdue(task, now),
  ).length;

  return `${counts.DONE} tasks completed; ${counts.TODO} to do, ${counts.IN_PROGRESS} in progress, and ${counts.REVIEW} in review. ${overdue} open tasks are overdue.`;
}
