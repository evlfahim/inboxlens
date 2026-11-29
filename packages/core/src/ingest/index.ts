import { randomUUID } from "node:crypto";
import type { Db } from "../db.js";
import type { NewItem } from "../schema.js";
import { dedupeHash } from "./hash.js";

export interface IngestResult {
  inserted: number;
  skipped: number;
  ids: string[];
}

export function ingestItems(db: Db, items: NewItem[]): IngestResult {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO items(id, source, title, body, tags, starred, archived, read, created_at, raw_ref, external_id, dedupe_hash)
    VALUES (@id, @source, @title, @body, @tags, @starred, @archived, @read, @created_at, @raw_ref, @external_id, @dedupe_hash)
  `);
  let inserted = 0;
  let skipped = 0;
  const ids: string[] = [];
  const run = db.transaction(() => {
    for (const item of items) {
      const hash = item.dedupe_hash ?? dedupeHash(item.source, item.external_id ?? null, item.title, item.body);
      const id = item.id ?? randomUUID();
      const created = item.created_at ?? new Date().toISOString();
      const res = insert.run({
        id,
        source: item.source,
        title: item.title,
        body: item.body,
        tags: JSON.stringify(item.tags ?? []),
        starred: item.starred ? 1 : 0,
        archived: item.archived ? 1 : 0,
        read: item.read ? 1 : 0,
        created_at: created,
        raw_ref: item.raw_ref ?? null,
        external_id: item.external_id ?? null,
        dedupe_hash: hash,
      });
      if (res.changes > 0) { inserted++; ids.push(id); } else skipped++;
    }
  });
  run();
  return { inserted, skipped, ids };
}

export * from "./mbox.js";
export * from "./imap.js";
export * from "./notes.js";
export * from "./clippings.js";
export * from "./hash.js";
