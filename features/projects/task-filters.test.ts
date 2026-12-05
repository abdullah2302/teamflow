import assert from "node:assert/strict";
import test from "node:test";

import { emptyTaskFilters, filterTasks } from "./task-filters";
import type { TaskItem } from "./types";

const tasks: TaskItem[] = [
  {
    id: "task-1",
    title: "Fix login bug",
    description: "Handle expired sessions",
    status: "IN_PROGRESS",
    priority: "HIGH",
    assignee: "Amina",
    due: "2026-12-03",
    labels: [{ id: "label-bug", name: "Bug", color: "ROSE" }],
    dependencies: [],
    position: 0,
  },
  {
    id: "task-2",
    title: "Write release notes",
    description: "",
    status: "TODO",
    priority: "LOW",
    assignee: null,
    due: null,
    labels: [],
    dependencies: [],
    position: 0,
  },
  {
    id: "task-3",
    title: "Close completed bug",
    description: "",
    status: "DONE",
    priority: "HIGH",
    assignee: "Amina",
    due: "2026-12-01",
    labels: [],
    dependencies: [],
    position: 0,
  },
];

test("combines text, status, priority, and assignee filters", () => {
  const result = filterTasks(
    tasks,
    {
      ...emptyTaskFilters,
      query: "expired",
      status: "IN_PROGRESS",
      priority: "HIGH",
      assignee: "Amina",
    },
    "2026-12-04",
  );

  assert.deepEqual(
    result.map((task) => task.id),
    ["task-1"],
  );
});

test("filters overdue open tasks and tasks without due dates", () => {
  assert.deepEqual(
    filterTasks(tasks, { ...emptyTaskFilters, due: "OVERDUE" }, "2026-12-04").map(
      (task) => task.id,
    ),
    ["task-1"],
  );
  assert.deepEqual(
    filterTasks(tasks, { ...emptyTaskFilters, due: "NO_DATE" }).map((task) => task.id),
    ["task-2"],
  );
});

test("supports filtering unassigned tasks", () => {
  assert.deepEqual(
    filterTasks(
      tasks,
      { ...emptyTaskFilters, assignee: "__unassigned__" },
      "2026-12-04",
    ).map((task) => task.id),
    ["task-2"],
  );
});

test("filters tasks by assigned workspace label", () => {
  assert.deepEqual(
    filterTasks(tasks, { ...emptyTaskFilters, labelId: "label-bug" }, "2026-12-04").map(
      (task) => task.id,
    ),
    ["task-1"],
  );
});
