import "server-only";

import { cacheTags, cachedQuery } from "@/lib/cache";

// Experiment for /app/debug/cache: a value that is only regenerated every 10 seconds,
// or immediately when the "debug-clock" tag is invalidated by hand.
export const getCachedClock = cachedQuery({
  name: "getCachedClock",
  revalidate: 10,
  tags: () => [cacheTags.debugClock],
  run: async () => ({ iso: new Date().toISOString() }),
});
