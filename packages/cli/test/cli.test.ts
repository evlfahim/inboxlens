import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, ingestItems } from "@inboxlens/core";
import { buildProgram } from "../src/cli.js";

let dir: string;
let dbPath: string;
let logs: string[];
let origLog: any;

function run(args: string[]): Promise<void> {
  logs = [];
  origLog = console.log;
  console.log = (...a: any[]) => { logs.push(a.join(" ")); };
  const program = buildProgram();
  program.exitOverride();
  return program.parseAsync(["node", "inboxlens", "--db", dbPath, ...args]).finally(() => {
    console.log = origLog;
  });
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "inboxlens-cli-"));
  dbPath = join(dir, "test.db");
  const db = openDatabase(dbPath);
  ingestItems(db, [
    { source: "note", title: "Buy milk", body: "2% organic", tags: ["errands"], read: false },
    { source: "note", title: "Call dentist", body: "10am", tags: ["health"], read: true },
    { source: "email", title: "Weekly report", body: "Q3 numbers", tags: ["work"], read: true, starred: true },
    { source: "clipping", title: "Local-first article", body: "Notes about local-first", tags: ["reading"], read: false },
  ]);
  db.close();
});

afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe("cli", () => {
  it("list shows all items", async () => {
    await run(["list"]);
    expect(logs.join("\n")).toContain("Buy milk");
    expect(logs.join("\n")).toContain("4 item(s)");
  });

  it("list --json outputs valid JSON", async () => {
    await run(["list", "--json"]);
    const parsed = JSON.parse(logs.join("\n"));
    expect(parsed).toHaveLength(4);
  });

  it("list --source filters", async () => {
    await run(["list", "--source", "note"]);
    const out = logs.join("\n");
    expect(out).toContain("Buy milk");
    expect(out).not.toContain("Weekly report");
  });

  it("search finds by query", async () => {
    await run(["search", "dentist"]);
    const out = logs.join("\n");
    expect(out).toContain("Call dentist");
    expect(out).not.toContain("Buy milk");
  });

  it("archive by id prefix", async () => {
    const db = openDatabase(dbPath);
    const row = db.prepare("SELECT id FROM items WHERE title='Buy milk'").get() as any;
    db.close();
    await run(["archive", row.id.slice(0, 6)]);
    expect(logs.join("\n")).toContain("archived: Buy milk");
    const db2 = openDatabase(dbPath);
    const r = db2.prepare("SELECT archived FROM items WHERE id=?").get(row.id) as any;
    db2.close();
    expect(r.archived).toBe(1);
  });

  it("archive-all-read archives read items", async () => {
    await run(["archive-all-read"]);
    expect(logs.join("\n")).toContain("archived 2");
  });

  it("undo restores last archive", async () => {
    await run(["archive-all-read"]);
    logs = [];
    await run(["undo"]);
    expect(logs.join("\n")).toContain("undone:");
  });

  it("export json outputs valid JSON", async () => {
    const outFile = join(dir, "out.json");
    await run(["export", "--format", "json", "--out", outFile]);
    const parsed = JSON.parse(require("node:fs").readFileSync(outFile, "utf8"));
    expect(parsed).toHaveLength(4);
  });

  it("export csv has header row", async () => {
    const outFile = join(dir, "out.csv");
    await run(["export", "--format", "csv", "--out", outFile]);
    const content = require("node:fs").readFileSync(outFile, "utf8");
    expect(content.split("\n")[0]).toContain("id,source,title");
  });

  it("ingest a note file", async () => {
    const noteFile = join(dir, "note.txt");
    writeFileSync(noteFile, "Test Note\nBody here\n");
    await run(["ingest", noteFile]);
    expect(logs.join("\n")).toContain("ingested 1");
  });
});

describe("cli sync", () => {
  it("syncs a directory and is idempotent", async () => {
    const { writeFileSync, mkdirSync } = await import("node:fs");
    const { join } = await import("node:path");
    const syncDir = join(dir, "sync");
    mkdirSync(syncDir);
    writeFileSync(join(syncDir, "n.txt"), "Sync Note\nbody");
    await run(["sync", syncDir]);
    expect(logs.join("\n")).toContain("inserted 1");
    logs = [];
    await run(["sync", syncDir]);
    expect(logs.join("\n")).toContain("inserted 0");
    expect(logs.join("\n")).toContain("skipped 1");
  });
});
