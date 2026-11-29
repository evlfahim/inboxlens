import type { Db } from "./db.js";
import type { Item } from "./schema.js";

export interface ArchiveAction {
  id: number;
  item_id: string;
  action: "archive" | "restore";
  previous_archived: number;
  created_at: string;
}

function rowToItem(r: any): Item {
  return {
    id: r.id, source: r.source, title: r.title, body: r.body,
    tags: JSON.parse(r.tags || "[]"),
    starred: r.starred === 1, archived: r.archived === 1, read: r.read === 1,
    created_at: r.created_at, raw_ref: r.raw_ref, external_id: r.external_id, dedupe_hash: r.dedupe_hash,
  };
}

function getItem(db: Db, id: string): Item | null {
  const r = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as any;
  return r ? rowToItem(r) : null;
}

function logAction(db: Db, itemId: string, action: "archive" | "restore", previous: number): void {
  db.prepare("INSERT INTO archive_history(item_id, action, previous_archived, created_at) VALUES (?, ?, ?, ?)")
    .run(itemId, action, previous, new Date().toISOString());
}

export function archiveItem(db: Db, id: string): Item {
  const item = getItem(db, id);
  if (!item) throw new Error(`Item not found: ${id}`);
  if (item.archived) return item;
  const run = db.transaction(() => {
    db.prepare("UPDATE items SET archived = 1 WHERE id = ?").run(id);
    logAction(db, id, "archive", 0);
  });
  run();
  return getItem(db, id)!;
}

export function restoreItem(db: Db, id: string): Item {
  const item = getItem(db, id);
  if (!item) throw new Error(`Item not found: ${id}`);
  if (!item.archived) return item;
  const run = db.transaction(() => {
    db.prepare("UPDATE items SET archived = 0 WHERE id = ?").run(id);
    logAction(db, id, "restore", 1);
  });
  run();
  return getItem(db, id)!;
}

export function setRead(db: Db, id: string, read: boolean): Item {
  const item = getItem(db, id);
  if (!item) throw new Error(`Item not found: ${id}`);
  db.prepare("UPDATE items SET read = ? WHERE id = ?").run(read ? 1 : 0, id);
  return getItem(db, id)!;
}

export function archiveAllRead(db: Db): { archived: string[] } {
  const rows = db.prepare("SELECT id FROM items WHERE read = 1 AND archived = 0").all() as { id: string }[];
  const run = db.transaction(() => {
    for (const r of rows) {
      db.prepare("UPDATE items SET archived = 1 WHERE id = ?").run(r.id);
      logAction(db, r.id, "archive", 0);
    }
  });
  run();
  return { archived: rows.map(r => r.id) };
}

export function undoArchive(db: Db): { undone: boolean; item_id?: string; archived?: boolean } {
  const last = db.prepare("SELECT * FROM archive_history ORDER BY id DESC LIMIT 1").get() as ArchiveAction | undefined;
  if (!last) return { undone: false };
  const run = db.transaction(() => {
    db.prepare("DELETE FROM archive_history WHERE id = ?").run(last.id);
    const newVal = last.action === "archive" ? 0 : 1;
    db.prepare("UPDATE items SET archived = ? WHERE id = ?").run(newVal, last.item_id);
  });
  run();
  return { undone: true, item_id: last.item_id, archived: last.action === "archive" ? false : true };
}

export function archiveHistory(db: Db, limit = 50): ArchiveAction[] {
  return db.prepare("SELECT * FROM archive_history ORDER BY id DESC LIMIT ?").all(limit) as ArchiveAction[];
}
