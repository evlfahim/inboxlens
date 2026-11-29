import { describe, it, expect, beforeEach } from "vitest";
import { openDatabase, ingestItems, archiveItem, restoreItem, undoArchive, archiveAllRead, setRead, archiveHistory, searchItems, type Db } from "../src/index.js";

let db: Db;
beforeEach(() => {
  db = openDatabase(":memory:");
  ingestItems(db, [
    { source: "note", title: "A", body: "a", read: true, created_at: "2026-01-01T00:00:00Z" },
    { source: "note", title: "B", body: "b", read: true, created_at: "2026-01-02T00:00:00Z" },
    { source: "note", title: "C", body: "c", read: false, created_at: "2026-01-03T00:00:00Z" },
  ]);
});

describe("archive/restore", () => {
  it("archives and restores an item", () => {
    const [a] = searchItems(db, { query: "A" });
    const arch = archiveItem(db, a.id);
    expect(arch.archived).toBe(true);
    const restored = restoreItem(db, a.id);
    expect(restored.archived).toBe(false);
  });
  it("is idempotent", () => {
    const [a] = searchItems(db, { query: "A" });
    archiveItem(db, a.id);
    const again = archiveItem(db, a.id);
    expect(again.archived).toBe(true);
    expect(archiveHistory(db).filter(h => h.item_id === a.id && h.action === "archive")).toHaveLength(1);
  });
  it("throws on unknown id", () => {
    expect(() => archiveItem(db, "nope")).toThrow();
  });
});

describe("undo", () => {
  it("undoes the last archive", () => {
    const [a] = searchItems(db, { query: "A" });
    archiveItem(db, a.id);
    const res = undoArchive(db);
    expect(res.undone).toBe(true);
    expect(res.item_id).toBe(a.id);
    expect(searchItems(db, { query: "A" })[0].archived).toBe(false);
  });
  it("undoes the last restore", () => {
    const [a] = searchItems(db, { query: "A" });
    archiveItem(db, a.id);
    restoreItem(db, a.id);
    const res = undoArchive(db);
    expect(res.undone).toBe(true);
    expect(searchItems(db, { query: "A" })[0].archived).toBe(true);
  });
  it("returns undone=false when history empty", () => {
    expect(undoArchive(db).undone).toBe(false);
  });
});

describe("archive-all-read", () => {
  it("archives only read, unarchived items", () => {
    const res = archiveAllRead(db);
    expect(res.archived).toHaveLength(2);
    expect(searchItems(db, { archived: true }).map(i => i.title).sort()).toEqual(["A", "B"]);
    expect(searchItems(db, { archived: false }).map(i => i.title)).toEqual(["C"]);
  });
  it("setRead toggles read flag", () => {
    const [c] = searchItems(db, { query: "C" });
    setRead(db, c.id, true);
    expect(searchItems(db, { query: "C" })[0].read).toBe(true);
  });
});
