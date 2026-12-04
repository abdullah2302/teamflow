import assert from "node:assert/strict";
import { test } from "node:test";

import { getUtcTomorrowRange } from "./due-date";

test("gets the next UTC calendar day even at the end of the month", () => {
  const { start, end } = getUtcTomorrowRange(new Date("2026-12-31T23:59:00.000Z"));

  assert.equal(start.toISOString(), "2027-01-01T00:00:00.000Z");
  assert.equal(end.toISOString(), "2027-01-02T00:00:00.000Z");
});

test("uses UTC day boundaries regardless of the current time", () => {
  const { start, end } = getUtcTomorrowRange(new Date("2026-07-14T08:30:00.000Z"));

  assert.equal(start.toISOString(), "2026-07-15T00:00:00.000Z");
  assert.equal(end.toISOString(), "2026-07-16T00:00:00.000Z");
});
