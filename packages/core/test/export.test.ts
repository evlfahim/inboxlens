import { describe, it, expect, beforeEach } from "vitest";
import { openDatabase, ingestItems, exportItems, toCsv, toJson, toMarkdown, type Db } from "../src/index.js";

let db: Db;
beforeEach(() => {
  db = openDatabase(":memory:");
  ingestItems(db, [
    { source: "email", title: "Quarterly report", body: "Revenue grew, costs fell", tags: ["finance"], created_at: "2026-01-10T00:00:00Z" },
    { source: "note", title: "Shopping list", body: "Milk and eggs", tags: ["personal"], created_at: "2026-02-01T00:00:00Z" },
    { source: "clipping", title: "FTS5 notes", body: "Full-text search in SQLite", tags: ["tech", "finance"], created_at: "2026-03-15T00:00:00Z", starred: true },
  ]);
});

describe("export", () => {
  it("exports JSON with all items", () => {
    const parsed = JSON.parse(exportItems(db, { format: "json" }));
    expect(parsed).toHaveLength(3);
    expect(parsed[0].title).toBeDefined();
  });
  it("exports CSV with header and escaping", () => {
    const csv = exportItems(db, { format: "csv" });
    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe("id,source,title,tags,starred,archived,read,created_at,raw_ref");
    expect(lines).toHaveLength(4);
    expect(csv).toContain("Quarterly report");
  });
  it("exports Markdown with headings and metadata", () => {
    const md = exportItems(db, { format: "markdown" });
    expect(md).toContain("# InboxLens Export");
    expect(md).toContain("## Quarterly report");
    expect(md).toContain("- Source: email");
    expect(md).toContain("- Tags: finance");
  });
  it("applies filters", () => {
    const parsed = JSON.parse(exportItems(db, { format: "json", tag: "finance" }));
    expect(parsed.map((i: { title: string }) => i.title).sort()).toEqual(["FTS5 notes", "Quarterly report"]);
  });
  it("applies date range filter", () => {
    const parsed = JSON.parse(exportItems(db, { format: "json", from: "2026-02-01T00:00:00Z" }));
    expect(parsed).toHaveLength(2);
  });
  it("toCsv escapes quotes and commas", () => {
    const csv = toCsv([{ id: "1", source: "note", title: 'He said "hi"', body: "x", tags: [], starred: false, archived: false, read: false, created_at: "2026-01-01T00:00:00Z", raw_ref: null, external_id: null, dedupe_hash: null }]);
    expect(csv).toContain('"He said ""hi"""');
  });
  it("toMarkdown includes starred status", () => {
    const md = toMarkdown([{ id: "1", source: "clipping", title: "T", body: "B", tags: ["t"], starred: true, archived: false, read: false, created_at: "2026-01-01T00:00:00Z", raw_ref: null, external_id: null, dedupe_hash: null }]);
    expect(md).toContain("starred");
  });
  it("toJson round-trips", () => {
    const items = JSON.parse(toJson([{ id: "1", source: "note", title: "T", body: "B", tags: ["a"], starred: false, archived: false, read: false, created_at: "2026-01-01T00:00:00Z", raw_ref: null, external_id: null, dedupe_hash: null }]));
    expect(items[0].tags).toEqual(["a"]);
  });
});
