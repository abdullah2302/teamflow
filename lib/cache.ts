import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";

// ---------------------------------------------------------------------------------------------
// Tags. One tag per workspace ("ws:<slug>") is attached to EVERY cached query of that workspace.
// Finer tags let a mutation invalidate only what it really changed.
// ---------------------------------------------------------------------------------------------
export const cacheTags = {
  workspace: (ws: string) => `ws:${ws}`,
  projects: (ws: string) => `projects:${ws}`, // project list, list stats, member counts
  project: (ws: string, project: string) => `project:${ws}:${project}`, // ONE project: detail, tasks, stats
  projectDecisions: (ws: string, project: string) => `project-decisions:${ws}:${project}`,
  projectPulses: (ws: string, project: string) => `project-pulses:${ws}:${project}`,
  members: (ws: string) => `members:${ws}`,
  activity: (ws: string) => `activity:${ws}`,
  debugClock: "debug-clock",
} as const;

export interface CacheEntryInfo {
  name: string;
  key: string;
  tags: string[];
  revalidate: number | false;
  generatedAt: string;
  hits: number;
  misses: number;
  lastAccess: string;
  invalidatedAt?: string;
}

export interface InvalidationInfo {
  tag: string;
  at: string;
  reason: string;
}

// In-memory bookkeeping for the debug page. It lives in ONE server process and is lost on restart.
// The cache itself (unstable_cache) is separate and persists on disk.
const g = globalThis as unknown as {
  __cacheRegistry?: Map<string, CacheEntryInfo>;
  __cacheInvalidations?: InvalidationInfo[];
};
const registry = (g.__cacheRegistry ??= new Map<string, CacheEntryInfo>());
const invalidations = (g.__cacheInvalidations ??= []);

export function cacheDebugEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" || process.env.ENABLE_CACHE_DEBUG === "true"
  );
}

interface CachedQueryDefinition<A extends string[], R> {
  /** Must be unique. Part of the cache key. */
  name: string;
  /** Bump when the cached JSON shape changes so older persisted results are ignored. */
  version?: number;
  /** Seconds before the entry expires on its own. false = only tags can invalidate it. */
  revalidate: number | false;
  tags: (...args: A) => string[];
  /** Normalize or reject arguments before constructing a cache key or reading the cache. */
  validate?: (...args: A) => A;
  run: (...args: A) => Promise<R>;
}

/**
 * Wraps a database query in the Data Cache (unstable_cache).
 *
 * Rules that keep this safe:
 * - arguments are plain strings (workspace slug, project slug) and are part of the cache key
 * - the result must be JSON-safe (no Date objects: use ISO strings)
 * - NEVER put cookies(), headers() or the current user inside `run`. Authorization is checked by the caller
 *   (requireMember) BEFORE the cached query is called, so a cache hit never skips a permission check.
 */
export function cachedQuery<A extends string[], R>(
  def: CachedQueryDefinition<A, R>,
): (...args: A) => Promise<R> {
  return async (...args: A): Promise<R> => {
    const validatedArgs = def.validate ? def.validate(...args) : args;
    const cacheKey = [
      def.name,
      ...(def.version ? [`v${def.version}`] : []),
      ...validatedArgs,
    ];
    const key = cacheKey.join(" | ");
    const tags = def.tags(...validatedArgs);
    let regenerated = false;

    const entry = await unstable_cache(
      async () => {
        regenerated = true; // only runs on a cache MISS
        return {
          value: await def.run(...validatedArgs),
          generatedAt: new Date().toISOString(),
        };
      },
      cacheKey,
      { tags, revalidate: def.revalidate },
    )();

    const previous = registry.get(key);
    registry.set(key, {
      name: def.name,
      key,
      tags,
      revalidate: def.revalidate,
      generatedAt: entry.generatedAt,
      hits: (previous?.hits ?? 0) + (regenerated ? 0 : 1),
      misses: (previous?.misses ?? 0) + (regenerated ? 1 : 0),
      lastAccess: new Date().toISOString(),
      // a regenerated entry is fresh again
      invalidatedAt: regenerated ? undefined : previous?.invalidatedAt,
    });

    return entry.value;
  };
}

/** Invalidate by tag. Call it from Server Actions or Route Handlers (never while rendering). */
export function invalidateTags(tagList: string[], reason: string): void {
  const now = new Date().toISOString();
  for (const tag of new Set(tagList)) {
    revalidateTag(tag);
    invalidations.unshift({ tag, at: now, reason });
    for (const entry of registry.values()) {
      if (entry.tags.includes(tag)) entry.invalidatedAt = now;
    }
  }
  invalidations.length = Math.min(invalidations.length, 50);
}

export function getCacheDebugSnapshot(): {
  entries: CacheEntryInfo[];
  invalidations: InvalidationInfo[];
} {
  return {
    entries: [...registry.values()].sort(
      (a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key),
    ),
    invalidations: [...invalidations],
  };
}
