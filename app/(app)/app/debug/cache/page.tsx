import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { faLayerGroup } from "@fortawesome/free-solid-svg-icons";

import { getCachedClock } from "@/features/debug/cached-clock";
import { invalidateTag, warmCaches } from "@/features/debug/actions";
import { Icon } from "@/features/icons/Icon";
import { listWorkspaces } from "@/features/workspaces/data";
import { requireUser } from "@/lib/auth";
import { cacheDebugEnabled, cacheTags, getCacheDebugSnapshot } from "@/lib/cache";
import { queryCatalog } from "@/lib/query-catalog";

export const metadata: Metadata = { title: "Cache debug" };
export const dynamic = "force-dynamic";

const cell = "px-3 py-2 align-top";
const head =
  "px-3 py-2 text-left text-xs font-bold tracking-wider uppercase text-ink-soft";

function ageLabel(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  return s < 120 ? `${s}s ago` : `${Math.round(s / 60)} min ago`;
}

export default async function CacheDebugPage() {
  const user = await requireUser();
  // Internal tool: only in development, or when ENABLE_CACHE_DEBUG=true.
  if (!cacheDebugEnabled()) notFound();

  const workspaces = await listWorkspaces(user.id);
  const mySlugs = new Set(workspaces.map((w) => w.slug));

  const renderedAt = new Date();
  const now = renderedAt.getTime();
  const clock = await getCachedClock(); // 10 s lifetime, tag "debug-clock"
  const snapshot = getCacheDebugSnapshot();

  // Only show entries and events of teams this person belongs to.
  const visible = (tags: string[]) =>
    tags.includes(cacheTags.debugClock) ||
    tags.some((t) => t.startsWith("ws:") && mySlugs.has(t.slice(3)));
  const entries = snapshot.entries.filter((e) => visible(e.tags));
  const events = snapshot.invalidations.filter(
    (e) =>
      visible([e.tag]) ||
      (e.tag.split(":")[1] !== undefined && mySlugs.has(e.tag.split(":")[1] as string)),
  );
  const tagOptions = [...new Set(entries.flatMap((e) => e.tags))].sort();

  return (
    <div className="bg-grid min-h-screen">
      <header className="border-edge bg-paper/90 flex items-center justify-between border-b-2 px-5 py-4 lg:px-10">
        <Link href="/app" className="font-display text-xl font-extrabold">
          TeamFlow <Icon icon={faLayerGroup} className="text-brand ml-1 inline size-4" />
        </Link>
        <span className="bg-amber text-ink rounded-full px-3 py-1 text-xs font-bold">
          Internal debug page
        </span>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-5 py-12">
        <div>
          <p className="text-brand text-xs font-bold tracking-widest uppercase">
            Caching
          </p>
          <h1 className="font-display mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Cache <span className="marker">debug</span>
          </h1>
          <p className="text-ink-soft mt-3 max-w-2xl">
            Every cached query with its tag and the moment it was generated. Entries are
            recorded by this server process only, so the list is empty after a restart
            until queries run again.
          </p>
        </div>

        {/* ---------- experiment ---------- */}
        <section className="sticker p-6">
          <h2 className="font-display text-2xl font-extrabold">
            Experiment: time and tags
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-ink-soft text-xs font-bold tracking-wider uppercase">
                This page rendered (never cached)
              </dt>
              <dd className="mt-1 font-mono text-sm">{renderedAt.toISOString()}</dd>
            </div>
            <div>
              <dt className="text-ink-soft text-xs font-bold tracking-wider uppercase">
                Cached clock generated (10 s, tag debug-clock)
              </dt>
              <dd className="mt-1 font-mono text-sm">{clock.iso}</dd>
            </div>
            <div>
              <dt className="text-ink-soft text-xs font-bold tracking-wider uppercase">
                Mode
              </dt>
              <dd className="mt-1 font-mono text-sm">{process.env.NODE_ENV}</dd>
            </div>
          </dl>
          <p className="text-ink-soft mt-4 text-sm">
            Reload the page: the first time is always new, then the cached clock stays the
            same for 10 seconds while the render time keeps changing. Use the button below
            to invalidate the tag and force a new value. Compare <code>npm run dev</code>{" "}
            with <code>npm run build &amp;&amp; npm start</code>.
          </p>
        </section>

        {/* ---------- controls ---------- */}
        <section className="grid gap-6 md:grid-cols-2">
          <form action={warmCaches} className="sticker space-y-3 p-5">
            <h2 className="font-display text-xl font-extrabold">
              Run all cached queries
            </h2>
            <p className="text-ink-soft text-sm">
              Fills the table for one team (hits and misses are counted).
            </p>
            <select
              name="workspace"
              className="border-edge bg-surface w-full rounded-xl border-2 px-3 py-2"
            >
              {workspaces.map((w) => (
                <option key={w.slug} value={w.slug}>
                  {w.name}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-brand">
              Run queries
            </button>
          </form>

          <form action={invalidateTag} className="sticker space-y-3 p-5">
            <h2 className="font-display text-xl font-extrabold">
              Invalidate a tag by hand
            </h2>
            <p className="text-ink-soft text-sm">
              Entries with this tag are regenerated on the next request.
            </p>
            <select
              name="tag"
              className="border-edge bg-surface w-full rounded-xl border-2 px-3 py-2"
            >
              {tagOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-brand">
              Invalidate
            </button>
          </form>
        </section>

        {/* ---------- live entries ---------- */}
        <section>
          <h2 className="font-display text-2xl font-extrabold">
            Cached entries (this process)
          </h2>
          <div className="sticker mt-4 overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead>
                <tr className="border-edge border-b-2">
                  <th className={head}>Query</th>
                  <th className={head}>Arguments</th>
                  <th className={head}>Tags</th>
                  <th className={head}>Lifetime</th>
                  <th className={head}>Generated at</th>
                  <th className={head}>State</th>
                  <th className={head}>Hits / misses</th>
                </tr>
              </thead>
              <tbody className="divide-line divide-y-2">
                {entries.map((e) => {
                  const expired =
                    e.revalidate !== false &&
                    now - new Date(e.generatedAt).getTime() > e.revalidate * 1000;
                  const state = e.invalidatedAt
                    ? "invalidated"
                    : expired
                      ? "expired"
                      : "fresh";
                  return (
                    <tr key={e.key}>
                      <td className={`${cell} font-bold`}>{e.name}</td>
                      <td className={`${cell} font-mono text-xs`}>
                        {e.key.split(" | ").slice(1).join(" / ") || "-"}
                      </td>
                      <td className={`${cell} font-mono text-xs`}>{e.tags.join(", ")}</td>
                      <td className={cell}>
                        {e.revalidate === false ? "tags only" : `${e.revalidate} s`}
                      </td>
                      <td className={cell}>
                        <span className="font-mono text-xs">{e.generatedAt}</span>
                        <span className="text-ink-soft block text-xs">
                          {ageLabel(e.generatedAt, now)}
                        </span>
                      </td>
                      <td className={cell}>
                        <span
                          className={`border-edge rounded-full border-2 px-2 py-0.5 text-xs font-bold ${state === "fresh" ? "bg-lime text-ink" : "bg-amber text-ink"}`}
                        >
                          {state}
                        </span>
                      </td>
                      <td className={cell}>
                        {e.hits} / {e.misses}
                      </td>
                    </tr>
                  );
                })}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-ink-soft px-3 py-6 text-center">
                      Nothing recorded yet. Press &quot;Run queries&quot; or open a
                      dashboard page.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl font-extrabold">Recent invalidations</h2>
          <ul className="sticker divide-line mt-4 divide-y-2">
            {events.slice(0, 15).map((ev, i) => (
              <li
                key={`${ev.at}-${ev.tag}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <span className="font-mono text-xs">{ev.tag}</span>
                <span className="text-ink-soft">{ev.reason}</span>
                <span className="font-mono text-xs">{ev.at}</span>
              </li>
            ))}
            {events.length === 0 && (
              <li className="text-ink-soft px-5 py-4 text-sm">
                No invalidations yet. Create or move a task.
              </li>
            )}
          </ul>
        </section>

        {/* ---------- catalog ---------- */}
        <section>
          <h2 className="font-display text-2xl font-extrabold">
            Every query and its caching rule
          </h2>
          <div className="sticker mt-4 overflow-x-auto">
            <table className="w-full min-w-[64rem] text-sm">
              <thead>
                <tr className="border-edge border-b-2">
                  <th className={head}>Query</th>
                  <th className={head}>Layer</th>
                  <th className={head}>Lifetime</th>
                  <th className={head}>Tags</th>
                  <th className={head}>Invalidated by</th>
                  <th className={head}>Why</th>
                </tr>
              </thead>
              <tbody className="divide-line divide-y-2">
                {queryCatalog.map((q) => (
                  <tr key={q.name}>
                    <td className={`${cell} font-bold`}>
                      {q.name}
                      <span className="text-ink-soft block font-mono text-[11px] font-normal">
                        {q.source}
                      </span>
                    </td>
                    <td className={cell}>{q.layer}</td>
                    <td className={cell}>{q.lifetime}</td>
                    <td className={`${cell} font-mono text-xs`}>{q.tags}</td>
                    <td className={cell}>{q.invalidatedBy}</td>
                    <td className={`${cell} text-ink-soft`}>{q.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
