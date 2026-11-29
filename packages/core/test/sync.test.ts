import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, syncPaths } from "../src/index.js";

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "inboxlens-sync-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe("syncPaths", () => {
  it("syncs a directory tree and is idempotent on re-run", () => {
    writeFileSync(join(dir, "a.txt"), "Note A\nbody a");
    mkdirSync(join(dir, "sub"));
    writeFileSync(join(dir, "sub", "b.txt"), "Note B\nbody b");
    writeFileSync(join(dir, "c.json"), JSON.stringify([{ url: "https://x/1", title: "Clip 1", excerpt: "e" }]));
    const db = openDatabase(":memory:");
    const r1 = syncPaths(db, dir);
    expect(r1.files).toBe(3);
    expect(r1.inserted).toBe(3);
    expect(r1.errors).toHaveLength(0);
    const r2 = syncPaths(db, dir);
    expect(r2.inserted).toBe(0);
    expect(r2.skipped).toBe(3);
    const count = db.prepare("SELECT COUNT(*) c FROM items").get() as { c: number };
    expect(count.c).toBe(3);
    db.close();
  });

  it("syncs a single file", () => {
    const f = join(dir, "one.txt");
    writeFileSync(f, "Single\nbody");
    const db = openDatabase(":memory:");
    const r = syncPaths(db, f);
    expect(r.inserted).toBe(1);
    db.close();
  });

  it("reports errors for unsupported/bad files without aborting", () => {
    writeFileSync(join(dir, "bad.json"), "not json");
    writeFileSync(join(dir, "good.txt"), "Good\nbody");
    const db = openDatabase(":memory:");
    const r = syncPaths(db, dir);
    expect(r.inserted).toBe(1);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].file).toContain("bad.json");
    db.close();
  });
});
