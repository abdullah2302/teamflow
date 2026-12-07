import assert from "node:assert/strict";
import test from "node:test";

import { getNavItems, isItemActive } from "./nav";

test("builds all workspace navigation links for the selected workspace", () => {
  assert.deepEqual(
    getNavItems("acme").map(({ label, href }) => [label, href]),
    [
      ["Overview", "/app/acme"],
      ["Projects", "/app/acme/projects"],
      ["Tasks", "/app/acme/tasks"],
      ["Team", "/app/acme/team"],
      ["Settings", "/app/acme/settings"],
    ],
  );
});

test("matches Overview exactly and keeps nested pages active under their section", () => {
  const [overview, projects, tasks] = getNavItems("acme");
  assert.ok(overview && projects && tasks);
  assert.equal(isItemActive("/app/acme", overview), true);
  assert.equal(isItemActive("/app/acme/projects", overview), false);
  assert.equal(isItemActive("/app/acme/projects/p1/activity", projects), true);
  assert.equal(isItemActive("/app/acme/tasks", tasks), true);
  assert.equal(isItemActive("/app/other/tasks", tasks), false);
});
