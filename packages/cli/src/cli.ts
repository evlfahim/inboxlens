#!/usr/bin/env node
import { Command } from "commander";
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  openDatabase, searchItems, exportItems, archiveItem, restoreItem,
  archiveAllRead, undoArchive, toggleStar, setRead,
  parseMbox, parseNote, parseClippings, ingestItems, syncPaths,
  type Item, type ItemSource, type Db,
} from "@inboxlens/core";

export interface CliContext {
  dbPath: string;
}

function resolveDbPath(opt?: string): string {
  return opt || process.env.INBOXLENS_DB || "./inboxlens.db";
}

function parseSources(s?: string): ItemSource | ItemSource[] | undefined {
  if (!s) return undefined;
  const parts = s.split(",").map((x) => x.trim()).filter(Boolean) as ItemSource[];
  return parts.length === 1 ? parts[0] : parts;
}

function parseBool(v: string | boolean | undefined): boolean | undefined {
  if (v === undefined) return undefined;
  if (typeof v === "boolean") return v;
  return ["true", "1", "yes", "y"].includes(v.toLowerCase());
}

function addFilterOptions(cmd: Command): Command {
  return cmd
    .option("--source <src>", "Filter by source (email|note|clipping, comma-separated)")
    .option("--tag <tag>", "Filter by tag")
    .option("--archived <bool>", "Filter by archived state (true|false)")
    .option("--starred <bool>", "Filter by starred state (true|false)")
    .option("--from <date>", "Only items created at/after this date")
    .option("--to <date>", "Only items created at/before this date")
    .option("--limit <n>", "Max items", (v) => parseInt(v, 10))
    .option("--offset <n>", "Skip items", (v) => parseInt(v, 10));
}

function filtersFrom(opts: any) {
  return {
    source: parseSources(opts.source),
    tag: opts.tag,
    archived: parseBool(opts.archived),
    starred: parseBool(opts.starred),
    from: opts.from,
    to: opts.to,
    limit: opts.limit,
    offset: opts.offset,
  };
}

function fmtItem(it: Item): string {
  const flags = [it.starred ? "★" : "", it.archived ? "[archived]" : "", it.read ? "" : "[unread]"].filter(Boolean).join(" ");
  const tags = it.tags.length ? ` (${it.tags.join(",")})` : "";
  return `${it.id.slice(0, 8)}  ${it.source.padEnd(8)}  ${it.title}${tags}  ${flags}`.trimEnd();
}

function printItems(items: Item[], json: boolean): void {
  if (json) {
    console.log(JSON.stringify(items, null, 2));
  } else {
    if (items.length === 0) { console.log("(no items)"); return; }
    for (const it of items) console.log(fmtItem(it));
    console.log(`-- ${items.length} item(s)`);
  }
}

export function buildProgram(): Command {
  const program = new Command();
  program
    .name("inboxlens")
    .description("Local-first triage inbox")
    .version("0.1.0")
    .option("--db <path>", "SQLite database path (or INBOXLENS_DB)");

  const list = addFilterOptions(program.command("list").description("List items"))
    .option("--json", "Output JSON")
    .action((opts) => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const items = searchItems(db, filtersFrom(opts));
        printItems(items, opts.json);
      } finally { db.close(); }
    });

  const search = addFilterOptions(program.command("search").description("Full-text search"))
    .option("--json", "Output JSON")
    .argument("<query>", "Search query")
    .action((query, opts) => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const items = searchItems(db, { ...filtersFrom(opts), query });
        printItems(items, opts.json);
      } finally { db.close(); }
    });

  program
    .command("archive")
    .description("Archive an item by id (prefix allowed)")
    .argument("<id>", "Item id (or unique prefix)")
    .action((id) => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const item = resolveId(db, id);
        const updated = archiveItem(db, item.id);
        console.log(`archived: ${updated.title}`);
      } finally { db.close(); }
    });

  program
    .command("restore")
    .description("Restore an archived item")
    .argument("<id>", "Item id (or unique prefix)")
    .action((id) => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const item = resolveId(db, id);
        const updated = restoreItem(db, item.id);
        console.log(`restored: ${updated.title}`);
      } finally { db.close(); }
    });

  program
    .command("star")
    .description("Toggle star on an item")
    .argument("<id>", "Item id (or unique prefix)")
    .action((id) => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const item = resolveId(db, id);
        const updated = toggleStar(db, item.id);
        console.log(`${updated.starred ? "starred" : "unstarred"}: ${updated.title}`);
      } finally { db.close(); }
    });

  program
    .command("read")
    .description("Mark an item read/unread")
    .argument("<id>", "Item id (or unique prefix)")
    .option("--unread", "Mark unread instead of read")
    .action((id, opts) => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const item = resolveId(db, id);
        const updated = setRead(db, item.id, !opts.unread);
        console.log(`${updated.read ? "marked read" : "marked unread"}: ${updated.title}`);
      } finally { db.close(); }
    });

  program
    .command("archive-all-read")
    .description("Archive all read items")
    .action(() => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const res = archiveAllRead(db);
        console.log(`archived ${res.archived.length} read item(s)`);
      } finally { db.close(); }
    });

  program
    .command("undo")
    .description("Undo the last archive/restore")
    .action(() => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const res = undoArchive(db);
        if (!res.undone) console.log("nothing to undo");
        else console.log(`undone: ${res.item_id} (archived=${res.archived})`);
      } finally { db.close(); }
    });

  const exportCmd = addFilterOptions(program.command("export").description("Export items"))
    .option("--format <fmt>", "markdown|json|csv", "markdown")
    .option("--out <file>", "Write to file instead of stdout")
    .action((opts) => {
      const fmt = opts.format as "markdown" | "json" | "csv";
      if (!["markdown", "json", "csv"].includes(fmt)) {
        console.error(`invalid format: ${fmt}`);
        process.exitCode = 1;
        return;
      }
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const out = exportItems(db, { ...filtersFrom(opts), format: fmt });
        if (opts.out) {
          writeFileSync(opts.out, out);
          console.log(`exported to ${opts.out}`);
        } else {
          process.stdout.write(out);
        }
      } finally { db.close(); }
    });

  const ingest = program.command("ingest").description("Ingest a file (.mbox, .txt note, .json clippings)")
    .argument("<file>", "File to ingest")
    .action((file) => {
      const raw = readFileSync(file, "utf8");
      let items;
      if (file.endsWith(".mbox")) items = parseMbox(raw);
      else if (file.endsWith(".json")) items = parseClippings(raw);
      else items = [parseNote(raw, file)];
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const res = ingestItems(db, items);
        console.log(`ingested ${res.inserted} item(s), skipped ${res.skipped} duplicate(s)`);
      } finally { db.close(); }
    });

  program
    .command("sync")
    .description("Sync a file or directory tree into the inbox (idempotent)")
    .argument("<path>", "File or directory to sync")
    .action((path) => {
      const db = openDatabase(resolveDbPath(program.opts().db));
      try {
        const res = syncPaths(db, path);
        console.log(`synced ${res.files} file(s): inserted ${res.inserted}, skipped ${res.skipped} duplicate(s)`);
        for (const e of res.errors) console.error(`error in ${e.file}: ${e.error}`);
        if (res.errors.length) process.exitCode = 1;
      } finally { db.close(); }
    });

  return program;
}

function resolveId(db: Db, idPrefix: string): Item {
  const rows = db.prepare("SELECT * FROM items WHERE id = ? OR id LIKE ?").all(idPrefix, `${idPrefix}%`) as any[];
  if (rows.length === 0) throw new Error(`Item not found: ${idPrefix}`);
  if (rows.length > 1) throw new Error(`Ambiguous id prefix: ${idPrefix} (${rows.length} matches)`);
  const r = rows[0];
  return {
    id: r.id, source: r.source, title: r.title, body: r.body,
    tags: JSON.parse(r.tags || "[]"),
    starred: r.starred === 1, archived: r.archived === 1, read: r.read === 1,
    created_at: r.created_at, raw_ref: r.raw_ref, external_id: r.external_id, dedupe_hash: r.dedupe_hash,
  };
}

export async function main(argv: string[] = process.argv): Promise<void> {
  const program = buildProgram();
  await program.parseAsync(argv);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exitCode = 1;
  });
}
