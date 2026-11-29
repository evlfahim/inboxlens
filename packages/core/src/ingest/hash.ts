import { createHash } from "node:crypto";

export function dedupeHash(source: string, externalId: string | null, title: string, body: string): string {
  const key = externalId ? `${source}|ext:${externalId}` : `${source}|content:${title}\n${body}`;
  return createHash("sha256").update(key).digest("hex");
}
