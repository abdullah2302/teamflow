import assert from "node:assert/strict";
import test from "node:test";

import {
  createProjectSchema,
  createTaskSchema,
  meetingActionItemsSchema,
  parseMoveColumns,
  projectDecisionSchema,
  projectPulseSchema,
  taskCommentSchema,
  workspaceLabelSchema,
} from "./schemas";

test("trims valid project values and validates required project fields", () => {
  assert.deepEqual(
    createProjectSchema.parse({
      name: "  Website Relaunch ",
      description: "  Refresh the customer website. ",
      status: "ACTIVE",
      dueDate: "2026-12-10",
      ownerId: "member-1",
      isPublic: false,
    }),
    {
      name: "Website Relaunch",
      description: "Refresh the customer website.",
      status: "ACTIVE",
      dueDate: "2026-12-10",
      ownerId: "member-1",
      isPublic: false,
    },
  );
  assert.equal(
    createProjectSchema.safeParse({
      name: "x",
      description: "",
      status: "INVALID",
      dueDate: "not-a-date",
      ownerId: "",
      isPublic: false,
    }).success,
    false,
  );
});

test("accepts manually entered action items with task details", () => {
  const parsed = meetingActionItemsSchema.safeParse([
    {
      title: "Send the revised launch plan",
      assigneeId: "member-1",
      dueDate: "2026-12-10",
      priority: "HIGH",
    },
  ]);

  assert.equal(parsed.success, true);
});

test("rejects invalid meeting follow-up dates, priorities, and empty action lists", () => {
  const actionItem = {
    title: "Send the revised launch plan",
    assigneeId: "",
    dueDate: "2026-12-10",
    priority: "HIGH",
  };
  assert.equal(meetingActionItemsSchema.safeParse([]).success, false);
  assert.equal(
    meetingActionItemsSchema.safeParse([{ ...actionItem, dueDate: "tomorrow" }]).success,
    false,
  );
  assert.equal(
    meetingActionItemsSchema.safeParse([{ ...actionItem, priority: "URGENT" }]).success,
    false,
  );
});

test("trims valid comments and rejects blank or oversized comments", () => {
  assert.equal(taskCommentSchema.parse("  Looks good.  "), "Looks good.");
  assert.equal(taskCommentSchema.safeParse("   ").success, false);
  assert.equal(taskCommentSchema.safeParse("x".repeat(2001)).success, false);
});

test("accepts an optional task description and enforces its limit", () => {
  const task = {
    title: "Plan the release",
    description: "",
    priority: "MEDIUM",
    assigneeId: "",
    dueDate: "",
    labelIds: [],
    dependencyIds: [],
  };
  assert.equal(createTaskSchema.safeParse(task).success, true);
  assert.equal(
    createTaskSchema.safeParse({ ...task, description: "x".repeat(4001) }).success,
    false,
  );
});

test("trims workspace label names and accepts only supported colors", () => {
  assert.deepEqual(workspaceLabelSchema.parse({ name: "  Bug  ", color: "ROSE" }), {
    name: "Bug",
    color: "ROSE",
  });
  assert.equal(
    workspaceLabelSchema.safeParse({ name: "x", color: "RED" }).success,
    false,
  );
});

test("validates project decisions and trims the recorded context", () => {
  assert.deepEqual(
    projectDecisionSchema.parse({
      title: "  Use email sign-in ",
      rationale: "  It keeps onboarding simple for the first release. ",
    }),
    {
      title: "Use email sign-in",
      rationale: "It keeps onboarding simple for the first release.",
    },
  );
  assert.equal(
    projectDecisionSchema.safeParse({ title: "No", rationale: "" }).success,
    false,
  );
  assert.equal(
    projectDecisionSchema.safeParse({
      title: "x".repeat(161),
      rationale: "Valid rationale",
    }).success,
    false,
  );
});

test("requires pulse progress and next focus while allowing an empty risk section", () => {
  assert.deepEqual(
    projectPulseSchema.parse({
      wins: "Released the account settings flow.",
      risks: "",
      focus: "Prepare the beta rollout.",
    }),
    {
      wins: "Released the account settings flow.",
      risks: "",
      focus: "Prepare the beta rollout.",
    },
  );
  assert.equal(
    projectPulseSchema.safeParse({ wins: "", risks: "", focus: "" }).success,
    false,
  );
  assert.equal(
    projectPulseSchema.safeParse({
      wins: "x".repeat(2001),
      risks: "",
      focus: "Prepare the beta rollout.",
    }).success,
    false,
  );
});

test("rejects empty task titles and more than twenty action items", () => {
  assert.equal(
    meetingActionItemsSchema.safeParse([
      { title: " ", assigneeId: "", dueDate: "", priority: "MEDIUM" },
    ]).success,
    false,
  );
  assert.equal(
    meetingActionItemsSchema.safeParse(
      Array.from({ length: 21 }, (_, index) => ({
        title: `Task ${index + 1}`,
        assigneeId: "",
        dueDate: "",
        priority: "MEDIUM",
      })),
    ).success,
    false,
  );
});

test("rejects duplicate task labels and dependencies", () => {
  const task = {
    title: "Plan the release",
    description: "",
    priority: "MEDIUM",
    assigneeId: "",
    dueDate: "",
    labelIds: ["label-1"],
    dependencyIds: ["task-1"],
  };
  assert.equal(
    createTaskSchema.safeParse({ ...task, labelIds: ["label-1", "label-1"] }).success,
    false,
  );
  assert.equal(
    createTaskSchema.safeParse({
      ...task,
      dependencyIds: ["task-1", "task-1"],
    }).success,
    false,
  );
});

test("accepts valid task move payloads and rejects malformed or invalid status data", () => {
  assert.deepEqual(
    parseMoveColumns(
      JSON.stringify([
        { status: "TODO", ids: ["task-1"] },
        { status: "DONE", ids: [] },
      ]),
    ),
    [
      { status: "TODO", ids: ["task-1"] },
      { status: "DONE", ids: [] },
    ],
  );
  assert.equal(parseMoveColumns("not-json"), null);
  assert.equal(parseMoveColumns(JSON.stringify([{ status: "BLOCKED", ids: [] }])), null);
  assert.equal(parseMoveColumns(JSON.stringify([])), null);
});
