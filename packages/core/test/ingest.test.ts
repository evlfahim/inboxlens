import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { openDatabase } from "../src/index.js";
import { parseMbox, parseImapMessage, parseNote, parseClippings, ingestItems } from "../src/ingest/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (n: string) => readFileSync(join(here, "fixtures", n), "utf8");

describe("mbox ingest", () => {
  it("parses messages with headers and body", () => {
    const items = parseMbox(fixture("sample.mbox"));
    expect(items).toHaveLength(2);
    expect(items[0].source).toBe("email");
    expect(items[0].title).toBe("Hello world");
    expect(items[0].body).toContain("First email body");
    expect(items[0].external_id).toBe("<msg-1@example.com>");
    expect(items[1].title).toBe("Second email");
  });
});

describe("imap ingest", () => {
  it("parses a single raw message", () => {
    const raw = "Subject: Test\nDate: Sat, 29 Nov 2026 10:00:00 +0000\nMessage-ID: <m1@x>\n\nBody text";
    const item = parseImapMessage(raw);
    expect(item.title).toBe("Test");
    expect(item.body).toBe("Body text");
    expect(item.external_id).toBe("<m1@x>");
  });
});

describe("note ingest", () => {
  it("uses first line as title", () => {
    const item = parseNote(fixture("sample.note.txt"), "sample.note.txt");
    expect(item.source).toBe("note");
    expect(item.title).toBe("My shopping list");
    expect(item.body).toContain("Buy milk");
  });
});

describe("clipping ingest", () => {
  it("parses JSON array of clippings", () => {
    const items = parseClippings(fixture("sample.clippings.json"));
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe("Article A");
    expect(items[0].raw_ref).toBe("https://example.com/a");
    expect(items[1].external_id).toBe("https://example.com/b");
  });
});

describe("ingestItems", () => {
  it("inserts and dedupes on re-ingest", () => {
    const db = openDatabase(":memory:");
    const items = parseMbox(fixture("sample.mbox"));
    const r1 = ingestItems(db, items);
    expect(r1.inserted).toBe(2);
    const r2 = ingestItems(db, items);
    expect(r2.inserted).toBe(0);
    expect(r2.skipped).toBe(2);
    const count = db.prepare("SELECT COUNT(*) c FROM items").get() as { c: number };
    expect(count.c).toBe(2);
    db.close();
  });
});
