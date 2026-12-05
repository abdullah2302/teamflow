import assert from "node:assert/strict";
import test from "node:test";

import {
  createTaskSchema,
  meetingActionItemsSchema,
  taskCommentSchema,
  workspaceLabelSchema,
} from "./schemas";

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
