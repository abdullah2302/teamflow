import assert from "node:assert/strict";
import test from "node:test";

import { createsDependencyCycle } from "./dependencies";

test("allows a dependency chain that does not reach the edited task", () => {
  const dependencies = new Map([
    ["task-b", ["task-a"]],
    ["task-c", ["task-b"]],
  ]);

  assert.equal(createsDependencyCycle("task-d", ["task-c"], dependencies), false);
});

test("rejects a dependency that reaches the edited task through existing links", () => {
  const dependencies = new Map([
    ["task-a", ["task-b"]],
    ["task-b", ["task-c"]],
  ]);

  assert.equal(createsDependencyCycle("task-c", ["task-a"], dependencies), true);
});

test("rejects a task depending on itself", () => {
  assert.equal(createsDependencyCycle("task-a", ["task-a"], new Map()), true);
});
