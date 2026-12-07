import assert from "node:assert/strict";
import test from "node:test";

import { isoDate, timeAgo } from "./format";

test("formats relative times at minute, hour, and day boundaries", () => {
  const now = new Date("2026-12-07T12:00:00.000Z");
  assert.equal(timeAgo(new Date("2026-12-07T11:59:00.000Z"), now), "1 min ago");
  assert.equal(timeAgo(new Date("2026-12-07T11:00:00.000Z"), now), "1 hour ago");
  assert.equal(timeAgo(new Date("2026-12-06T12:00:00.000Z"), now), "Yesterday");
  assert.equal(timeAgo(new Date("2026-12-04T12:00:00.000Z"), now), "3 days ago");
});

test("formats nullable dates as ISO calendar dates", () => {
  assert.equal(isoDate(new Date("2026-12-07T23:59:59.000Z")), "2026-12-07");
  assert.equal(isoDate(null), null);
});
