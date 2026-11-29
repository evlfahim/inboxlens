import type { Db } from "./db.js";
import type { Item } from "./schema.js";

function rowToItem(r: any): Item {
  return {
    id: r.id, source: r.source, title: r.title, body: r.body,
    tags: JSON.parse(r.tags || "[]"),
    starred: r.starred === 1, archived: r.archived === 1, read: r.read === 1,
    created_at: r.created_at, raw_ref: r.raw_ref, external_id: r.external_id, dedupe_hash: r.dedupe_hash,
  };
}

export function toggleStar(db: Db, id: string): Item {
  const r = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as any;
  if (!r) throw new Error(`Item not found: ${id}`);
  db.prepare("UPDATE items SET starred = ? WHERE id = ?").run(r.starred ? 0 : 1, id);
  return rowToItem(db.prepare("SELECT * FROM items WHERE id = ?").get(id));
}
