import assert from "node:assert/strict";
import test from "node:test";

import { meetingActionItemsSchema } from "./schemas";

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
