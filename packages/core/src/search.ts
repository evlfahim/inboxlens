import type { Db } from "./db.js";
import type { Item, ItemSource } from "./schema.js";

export interface SearchFilters {
  query?: string;
  source?: ItemSource | ItemSource[];
  tag?: string;
  archived?: boolean;
  starred?: boolean;
  from?: string; // ISO date
  to?: string;   // ISO date
  limit?: number;
  offset?: number;
}

interface Row {
  id: string; source: string; title: string; body: string; tags: string;
  starred: number; archived: number; read: number; created_at: string; raw_ref: string | null;
  external_id: string | null; dedupe_hash: string | null;
}

function rowToItem(r: Row): Item {
  return {
    id: r.id,
    source: r.source as ItemSource,
    title: r.title,
    body: r.body,
    tags: JSON.parse(r.tags || "[]"),
    starred: r.starred === 1,
    archived: r.archived === 1,
    read: r.read === 1,
    created_at: r.created_at,
    raw_ref: r.raw_ref,
    external_id: r.external_id,
    dedupe_hash: r.dedupe_hash,
  };
}

function escapeFts(q: string): string {
  // quote each token to avoid FTS5 syntax errors
  return q.split(/\s+/).filter(Boolean).map((t) => `"${t.replace(/"/g, '""')}"`).join(" ");
}

export function searchItems(db: Db, filters: SearchFilters = {}): Item[] {
  const where: string[] = [];
  const params: Record<string, unknown> = {};

  if (filters.query && filters.query.trim()) {
    where.push("items.rowid IN (SELECT rowid FROM items_fts WHERE items_fts MATCH @q)");
    params.q = escapeFts(filters.query);
  }
  if (filters.source) {
    const srcs = Array.isArray(filters.source) ? filters.source : [filters.source];
    if (srcs.length) {
      where.push(`items.source IN (${srcs.map((_, i) => `@src${i}`).join(",")})`);
      srcs.forEach((s, i) => (params[`src${i}`] = s));
    }
  }
  if (filters.tag) {
    where.push("EXISTS (SELECT 1 FROM json_each(items.tags) WHERE json_each.value = @tag)");
    params.tag = filters.tag;
  }
  if (filters.archived !== undefined) {
    where.push("items.archived = @archived");
    params.archived = filters.archived ? 1 : 0;
  }
  if (filters.starred !== undefined) {
    where.push("items.starred = @starred");
    params.starred = filters.starred ? 1 : 0;
  }
  if (filters.from) {
    where.push("items.created_at >= @from");
    params.from = filters.from;
  }
  if (filters.to) {
    where.push("items.created_at <= @to");
    params.to = filters.to;
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const limit = filters.limit ?? 100;
  const offset = filters.offset ?? 0;
  const sql = `SELECT items.* FROM items ${whereSql} ORDER BY items.created_at DESC LIMIT @limit OFFSET @offset`;
  params.limit = limit;
  params.offset = offset;
  const rows = db.prepare(sql).all(params) as Row[];
  return rows.map(rowToItem);
}

export function countItems(db: Db, filters: SearchFilters = {}): number {
  const where: string[] = [];
  const params: Record<string, unknown> = {};
  if (filters.query && filters.query.trim()) {
    where.push("items.rowid IN (SELECT rowid FROM items_fts WHERE items_fts MATCH @q)");
    params.q = escapeFts(filters.query);
  }
  if (filters.source) {
    const srcs = Array.isArray(filters.source) ? filters.source : [filters.source];
    if (srcs.length) {
      where.push(`items.source IN (${srcs.map((_, i) => `@src${i}`).join(",")})`);
      srcs.forEach((s, i) => (params[`src${i}`] = s));
    }
  }
  if (filters.tag) {
    where.push("EXISTS (SELECT 1 FROM json_each(items.tags) WHERE json_each.value = @tag)");
    params.tag = filters.tag;
  }
  if (filters.archived !== undefined) { where.push("items.archived = @archived"); params.archived = filters.archived ? 1 : 0; }
  if (filters.starred !== undefined) { where.push("items.starred = @starred"); params.starred = filters.starred ? 1 : 0; }
  if (filters.from) { where.push("items.created_at >= @from"); params.from = filters.from; }
  if (filters.to) { where.push("items.created_at <= @to"); params.to = filters.to; }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const row = db.prepare(`SELECT COUNT(*) AS c FROM items ${whereSql}`).get(params) as { c: number };
  return row.c;
}
