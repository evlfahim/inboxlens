import { readdirSync, statSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";
import type { Db } from "./db.js";
import type { NewItem } from "./schema.js";
import { ingestItems, type IngestResult } from "./ingest/index.js";
import { parseMbox } from "./ingest/mbox.js";
import { parseNote } from "./ingest/notes.js";
import { parseClippings } from "./ingest/clippings.js";

export interface SyncResult extends IngestResult {
  files: number;
  errors: { file: string; error: string }[];
}

function itemsFromFile(file: string): NewItem[] {
  const raw = readFileSync(file, "utf8");
  const ext = extname(file).toLowerCase();
  if (ext === ".mbox") return parseMbox(raw);
  if (ext === ".json") return parseClippings(raw);
  if (ext === ".txt" || ext === ".md") return [parseNote(raw, file)];
  throw new Error(`unsupported file type: ${ext}`);
}

function collectFiles(path: string): string[] {
  const st = statSync(path);
  if (st.isFile()) return [path];
  const out: string[] = [];
  for (const entry of readdirSync(path)) {
    const p = join(path, entry);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...collectFiles(p));
    else if (/\.(mbox|json|txt|md)$/i.test(entry)) out.push(p);
  }
  return out.sort();
}

/** Ingest a file or directory tree; dedupe makes re-runs idempotent. */
export function syncPaths(db: Db, path: string): SyncResult {
  const files = collectFiles(path);
  const errors: { file: string; error: string }[] = [];
  let inserted = 0, skipped = 0;
  const ids: string[] = [];
  for (const f of files) {
    try {
      const res = ingestItems(db, itemsFromFile(f));
      inserted += res.inserted; skipped += res.skipped; ids.push(...res.ids);
    } catch (err: any) {
      errors.push({ file: f, error: err?.message ?? String(err) });
    }
  }
  return { inserted, skipped, ids, files: files.length, errors };
}
