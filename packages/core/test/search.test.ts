import { describe, it, expect, beforeEach } from "vitest";
import { openDatabase, ingestItems, searchItems, countItems, type Db } from "../src/index.js";

let db: Db;
beforeEach(() => {
  db = openDatabase(":memory:");
  ingestItems(db, [
    { source: "email", title: "Quarterly report", body: "Revenue grew this quarter", tags: ["finance"], created_at: "2026-01-10T00:00:00Z" },
    { source: "note", title: "Shopping list", body: "Milk and eggs", tags: ["personal"], created_at: "2026-02-01T00:00:00Z" },
    { source: "clipping", title: "FTS5 notes", body: "Full-text search in SQLite", tags: ["tech", "finance"], created_at: "2026-03-15T00:00:00Z" },
    { source: "email", title: "Meeting notes", body: "Discussed roadmap", tags: [], archived: true, created_at: "2026-04-01T00:00:00Z" },
  ]);
});

describe("search", () => {
  it("full-text search matches title and body", () => {
    expect(searchItems(db, { query: "revenue" }).map(i => i.title)).toEqual(["Quarterly report"]);
    expect(searchItems(db, { query: "search" }).map(i => i.title)).toContain("FTS5 notes");
  });
  it("filters by source", () => {
    expect(searchItems(db, { source: "email" })).toHaveLength(2);
    expect(searchItems(db, { source: ["email", "note"] })).toHaveLength(3);
  });
  it("filters by tag", () => {
    expect(searchItems(db, { tag: "finance" }).map(i => i.title).sort()).toEqual(["FTS5 notes", "Quarterly report"]);
  });
  it("filters by archived", () => {
    expect(searchItems(db, { archived: false })).toHaveLength(3);
    expect(searchItems(db, { archived: true })).toHaveLength(1);
  });
  it("filters by date range", () => {
    const r = searchItems(db, { from: "2026-02-01T00:00:00Z", to: "2026-03-31T00:00:00Z" });
    expect(r.map(i => i.title).sort()).toEqual(["FTS5 notes", "Shopping list"]);
  });
  it("combines query + filters", () => {
    const r = searchItems(db, { query: "notes", source: "email" });
    expect(r.map(i => i.title)).toEqual(["Meeting notes"]);
  });
  it("countItems matches searchItems length", () => {
    expect(countItems(db, { tag: "finance" })).toBe(2);
    expect(countItems(db, {})).toBe(4);
  });
  it("handles FTS special characters safely", () => {
    expect(() => searchItems(db, { query: '"unbalanced' })).not.toThrow();
  });
});
