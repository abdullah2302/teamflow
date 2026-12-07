import assert from "node:assert/strict";
import test from "node:test";

import { getWeekStartIso, getWeekStartUtc } from "./weekly-pulse";

test("uses Monday as the UTC start of the week", () => {
  assert.equal(getWeekStartIso(new Date("2026-12-07T21:00:00.000Z")), "2026-12-07");
  assert.equal(getWeekStartIso(new Date("2026-12-13T23:59:00.000Z")), "2026-12-07");
});

test("handles Sunday before the Unix epoch and month/year boundaries", () => {
  assert.equal(getWeekStartIso(new Date("2027-01-03T11:00:00.000Z")), "2026-12-28");
  assert.equal(
    getWeekStartUtc(new Date("1969-12-28T12:00:00.000Z")).toISOString(),
    "1969-12-22T00:00:00.000Z",
  );
});
