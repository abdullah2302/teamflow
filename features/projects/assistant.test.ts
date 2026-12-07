import assert from "node:assert/strict";
import test from "node:test";

import {
  buildHandoffBrief,
  buildRetrospective,
  findPossibleDuplicateTasks,
  findScopeReviewTasks,
  suggestTaskTriage,
} from "./assistant";
import type { ProjectDetail, TaskItem } from "./types";

const project: ProjectDetail = {
  id: "project-1",
  slug: "launch",
  name: "Customer portal launch",
  description: "Build and release the customer account portal.",
  status: "ACTIVE",
  isPublic: false,
  owner: "Amina",
  due: "2026-12-20",
};

function task(id: string, title: string, overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title,
    description: "",
    status: "TODO",
    priority: "LOW",
    assignee: null,
    due: null,
    labels: [],
    dependencies: [],
    position: 0,
    ...overrides,
  };
}

test("finds likely duplicate task titles but ignores unrelated titles", () => {
  const tasks = [
    task("a", "Review customer portal release plan"),
    task("b", "Review the customer portal release plan"),
    task("c", "Order team lunch"),
  ];

  assert.deepEqual(
    findPossibleDuplicateTasks(tasks).map(({ first, second }) => [first.id, second.id]),
    [["a", "b"]],
  );
});

test("finds unfinished tasks that appear outside the project scope", () => {
  const inScope = task("a", "Build customer portal account settings");
  const outOfScope = task("b", "Organize office celebration invitations");
  const done = task("c", "Prepare unrelated annual office event", { status: "DONE" });

  assert.deepEqual(findScopeReviewTasks(project, [inScope, outOfScope, done]), [
    outOfScope,
  ]);
});

test("suggests urgent priority and balances assignment across joined members", () => {
  const urgent = task("urgent", "Ship account flow", { due: "2026-12-08" });
  const later = task("later", "Polish account flow", { due: "2026-12-20" });
  const suggestions = suggestTaskTriage(
    [urgent, later],
    [
      { name: "Amina", joined: true, openTasks: 2 },
      { name: "Bilal", joined: true, openTasks: 1 },
      { name: "Invited", joined: false, openTasks: 0 },
    ],
    new Date("2026-12-07T12:00:00.000Z"),
  );

  assert.deepEqual(
    suggestions.map(({ task: item, priority, owner }) => [item.id, priority, owner]),
    [
      ["urgent", "HIGH", "Bilal"],
      ["later", null, "Bilal"],
    ],
  );
});

test("builds a handoff summary with progress, overdue tasks, and next tasks", () => {
  const tasks = [
    task("done", "Finish login", { status: "DONE" }),
    task("late", "Fix account permissions", { due: "2026-12-06" }),
    task("next", "Review onboarding", { due: "2026-12-10" }),
  ];

  assert.equal(
    buildHandoffBrief(project, tasks, new Date("2026-12-07T12:00:00.000Z")),
    [
      "Customer portal launch is active and 33% complete (1 done, 2 open).",
      "Owner: Amina. Due: 2026-12-20.",
      "Overdue: Fix account permissions.",
      "Next open tasks: Fix account permissions; Review onboarding.",
    ].join("\n"),
  );
});

test("summarizes retrospective status totals and excludes completed tasks from overdue", () => {
  const tasks = [
    task("todo", "Plan onboarding"),
    task("progress", "Build onboarding", { status: "IN_PROGRESS" }),
    task("review", "Review onboarding", { status: "REVIEW" }),
    task("done", "Finish onboarding", { status: "DONE", due: "2026-12-01" }),
    task("late", "Fix onboarding", { due: "2026-12-06" }),
  ];

  assert.equal(
    buildRetrospective(tasks, new Date("2026-12-07T12:00:00.000Z")),
    "1 tasks completed; 2 to do, 1 in progress, and 1 in review. 1 open tasks are overdue.",
  );
});
