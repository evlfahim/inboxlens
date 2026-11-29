import type { Db } from "./db.js";
import type { Item } from "./schema.js";
import { searchItems, type SearchFilters } from "./search.js";

export type ExportFormat = "markdown" | "json" | "csv";

export interface ExportOptions extends SearchFilters {
  format?: ExportFormat;
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(items: Item[]): string {
  const header = ["id", "source", "title", "tags", "starred", "archived", "read", "created_at", "raw_ref"];
  const lines = [header.join(",")];
  for (const it of items) {
    lines.push([
      it.id, it.source, it.title, it.tags.join(";"),
      it.starred ? "true" : "false", it.archived ? "true" : "false", it.read ? "true" : "false",
      it.created_at, it.raw_ref ?? "",
    ].map(csvEscape).join(","));
  }
  return lines.join("\n") + "\n";
}

export function toJson(items: Item[]): string {
  return JSON.stringify(items, null, 2) + "\n";
}

export function toMarkdown(items: Item[]): string {
  const parts: string[] = ["# InboxLens Export", "", `Exported ${items.length} item(s)`, ""];
  for (const it of items) {
    const flags = [it.starred ? "starred" : null, it.archived ? "archived" : null, it.read ? "read" : null].filter(Boolean).join(", ");
    parts.push(`## ${it.title}`);
    parts.push("");
    parts.push(`- Source: ${it.source}`);
    parts.push(`- Created: ${it.created_at}`);
    if (it.tags.length) parts.push(`- Tags: ${it.tags.join(", ")}`);
    if (flags) parts.push(`- Status: ${flags}`);
    if (it.raw_ref) parts.push(`- Ref: ${it.raw_ref}`);
    parts.push("");
    parts.push(it.body.trim());
    parts.push("");
    parts.push("---");
    parts.push("");
  }
  return parts.join("\n");
}

export function exportItems(db: Db, options: ExportOptions = {}): string {
  const { format = "markdown", ...filters } = options;
  const items = searchItems(db, { ...filters, limit: filters.limit ?? 10000 });
  switch (format) {
    case "json": return toJson(items);
    case "csv": return toCsv(items);
    case "markdown":
    default: return toMarkdown(items);
  }
}
