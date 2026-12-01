/* eslint-disable no-console */
// Tiny helpers for the Day 4 "no request waterfalls" proof.

const enabled = process.env.QUERY_LOG !== "off";

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Demo-only latency so streaming with <Suspense> is visible. Control it with SLOW_STATS_MS. */
export function simulateLatency(): Promise<void> {
  const ms = Number(process.env.SLOW_STATS_MS ?? 1500);
  return ms > 0 ? sleep(ms) : Promise.resolve();
}

export interface QueryLog {
  /** Run one query and log when it started (relative to the request) and how long it took. */
  run<T>(label: string, fn: () => Promise<T>): Promise<T>;
  /** Log the wall time of the blocking queries next to what they would cost one after another. */
  summary(label: string): void;
}

export function createQueryLog(name: string): QueryLog {
  const t0 = performance.now();
  let sequentialMs = 0;

  return {
    async run<T>(label: string, fn: () => Promise<T>): Promise<T> {
      const start = performance.now() - t0;
      try {
        return await fn();
      } finally {
        const took = performance.now() - t0 - start;
        if (!label.includes("streamed")) sequentialMs += took;
        if (enabled) {
          console.log(
            `[db] ${name} | ${label.padEnd(26)} start +${start.toFixed(0).padStart(4)}ms  took ${took.toFixed(0).padStart(4)}ms`,
          );
        }
      }
    },
    summary(label: string) {
      if (!enabled) return;
      const wall = performance.now() - t0;
      console.log(
        `[db] ${name} | ${label}: wall ${wall.toFixed(0)}ms vs ${sequentialMs.toFixed(0)}ms if run one after another`,
      );
    },
  };
}
