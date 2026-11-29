import type { NewItem } from "../schema.js";

/** Parse a plain-text note file into a note item. First line is the title. */
export function parseNote(raw: string, ref?: string): NewItem {
  const lines = raw.split(/\r?\n/);
  const title = (lines[0] ?? "").trim() || "(untitled note)";
  const body = lines.slice(1).join("\n").trim();
  return {
    source: "note",
    title,
    body,
    tags: [],
    starred: false,
    archived: false,
    created_at: new Date().toISOString(),
    raw_ref: ref ?? null,
    external_id: ref ?? null,
  };
}
