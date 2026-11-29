import { describe, it, expect } from "vitest";
import { openDatabase, schemaVersion, migrate, MIGRATIONS } from "../src/index.js";

describe("schema migration", () => {
  it("creates items table with expected columns", () => {
    const db = openDatabase(":memory:");
    const cols = db.prepare("PRAGMA table_info(items)").all() as { name: string; type: string; notnull: number }[];
    const names = cols.map((c) => c.name);
    for (const col of ["id","source","title","body","tags","starred","archived","created_at","raw_ref","external_id","dedupe_hash"]) {
      expect(names).toContain(col);
    }
    db.close();
  });

  it("records migration version", () => {
    const db = openDatabase(":memory:");
    expect(schemaVersion(db)).toBe(MIGRATIONS[MIGRATIONS.length - 1].version);
    db.close();
  });

  it("is idempotent", () => {
    const db = openDatabase(":memory:");
    const before = schemaVersion(db);
    // re-run migrate via openDatabase on same connection is not possible; call migrate directly
    migrate(db);
    expect(schemaVersion(db)).toBe(before);
    db.close();
  });

  it("enforces source check constraint", () => {
    const db = openDatabase(":memory:");
    expect(() =>
      db.prepare("INSERT INTO items(id, source, title, body, created_at) VALUES ('x','bogus','','','2026-01-01')").run()
    ).toThrow();
    db.close();
  });

  it("enforces unique dedupe_hash", () => {
    const db = openDatabase(":memory:");
    db.prepare("INSERT INTO items(id, source, title, body, created_at, dedupe_hash) VALUES ('a','note','','','2026-01-01','h')").run();
    expect(() =>
      db.prepare("INSERT INTO items(id, source, title, body, created_at, dedupe_hash) VALUES ('b','note','','','2026-01-01','h')").run()
    ).toThrow();
    db.close();
  });
});
