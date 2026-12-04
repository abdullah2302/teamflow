/* eslint-disable no-console */
// 1. Fails when an exported query is missing from lib/query-catalog.ts (or the catalog lists a ghost).
// 2. Keeps the table in docs/caching.md identical to the catalog.
//    npm run check:caching            -> check only
//    npm run check:caching -- --write -> regenerate the table in docs/caching.md
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { queryCatalog } from "../lib/query-catalog";

const root = join(__dirname, "..");
const sources = [
  "src/server/data/project-queries.ts",
  "src/server/data/workspace-queries.ts",
  "lib/auth.ts",
  "features/debug/cached-clock.ts",
];

const exported = new Set<string>();
for (const file of sources) {
  const text = readFileSync(join(root, file), "utf8");
  for (const m of text.matchAll(/^export (?:async )?function (\w+)/gm))
    exported.add(m[1] as string);
  for (const m of text.matchAll(/^export const (\w+)\s*=/gm))
    exported.add(m[1] as string);
}

const documented = new Set(queryCatalog.map((q) => q.name));
const missing = [...exported].filter((name) => !documented.has(name));
const unknown = [...documented].filter((name) => !exported.has(name));

console.log(`${exported.size} exported queries, ${documented.size} catalog entries.`);
if (missing.length)
  console.error("Missing from lib/query-catalog.ts:", missing.join(", "));
if (unknown.length)
  console.error("In the catalog but not exported anywhere:", unknown.join(", "));
if (missing.length || unknown.length) process.exit(1);

// ---- docs/caching.md table ----
const START = "<!-- QUERY-TABLE:START -->";
const END = "<!-- QUERY-TABLE:END -->";
const esc = (s: string) => s.replaceAll("|", "\\|");

const table = [
  "| Query | Source | Cached? | Lifetime | Tags | Invalidated by | Why |",
  "| ----- | ------ | ------- | -------- | ---- | -------------- | --- |",
  ...queryCatalog.map(
    (q) =>
      `| \`${q.name}\` | \`${q.source}\` | ${q.layer} | ${esc(q.lifetime)} | ${esc(q.tags)} | ${esc(q.invalidatedBy)} | ${esc(q.reason)} |`,
  ),
].join("\n");

const docPath = join(root, "docs/caching.md");
const doc = readFileSync(docPath, "utf8");
const from = doc.indexOf(START);
const to = doc.indexOf(END);
if (from === -1 || to === -1) {
  console.error(`docs/caching.md must contain ${START} and ${END}`);
  process.exit(1);
}
const next = `${doc.slice(0, from + START.length)}\n\n${table}\n\n${doc.slice(to)}`;

// Prettier re-pads Markdown tables, so compare the CELLS of the rows, not the raw text.
function rows(markdown: string): string[][] {
  return markdown
    .split("\n")
    .filter((line) => line.trim().startsWith("|") && !/^\|[\s:|-]+\|$/.test(line.trim()))
    .map((line) =>
      line
        .trim()
        .replace(/^\||\|$/g, "")
        .split(/(?<!\\)\|/)
        .map((cell) => cell.trim()),
    );
}

if (process.argv.includes("--write")) {
  writeFileSync(docPath, next);
  console.log("docs/caching.md table regenerated.");
} else {
  const current = rows(doc.slice(from + START.length, to));
  const expected = rows(table);
  if (JSON.stringify(current) !== JSON.stringify(expected)) {
    console.error(
      "docs/caching.md table is out of date. Run: npm run check:caching -- --write",
    );
    process.exit(1);
  }
}

console.log("Caching table covers 100% of queries.");
