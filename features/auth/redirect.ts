/** Only allow redirects to a path on this site: "/app/acme" yes, "https://evil.com" and "//evil.com" no. */
export function safeNext(next: string | null | undefined, fallback = "/app"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\"))
    return fallback;
  return next;
}
