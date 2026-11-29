// Local API server for the InboxLens web UI.
// Used by `vite dev` (via the vite plugin) and `npm run serve` (production).
import { createServer } from "node:http";
import { openDatabase, searchItems, countItems, archiveItem, restoreItem, toggleStar, archiveAllRead, undoArchive, exportItems, ingestItems } from "@inboxlens/core";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.INBOXLENS_DB || path.join(__dirname, ".inboxlens.db");
const db = openDatabase(DB_PATH);

function parseFilters(url) {
  const q = url.searchParams;
  const filters = {};
  if (q.get("query")) filters.query = q.get("query");
  if (q.get("source")) filters.source = q.get("source");
  if (q.get("tag")) filters.tag = q.get("tag");
  if (q.get("archived") === "0") filters.archived = false;
  else if (q.get("archived") === "1") filters.archived = true;
  if (q.get("starred") === "0") filters.starred = false;
  else if (q.get("starred") === "1") filters.starred = true;
  if (q.get("from")) filters.from = q.get("from");
  if (q.get("to")) filters.to = q.get("to");
  if (q.get("limit")) filters.limit = Number(q.get("limit"));
  if (q.get("offset")) filters.offset = Number(q.get("offset"));
  return filters;
}

function send(res, status, body, headers = {}) {
  const isStr = typeof body === "string";
  res.writeHead(status, { "Content-Type": isStr ? "text/plain; charset=utf-8" : "application/json; charset=utf-8", ...headers });
  res.end(isStr ? body : JSON.stringify(body));
}

export function handleApi(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean); // ["api", ...]
  if (parts[0] !== "api") return false;
  try {
    if (url.pathname === "/api/items" && req.method === "GET") {
      const filters = parseFilters(url);
      const items = searchItems(db, filters);
      const total = countItems(db, filters);
      send(res, 200, { items, total });
      return true;
    }
    if (url.pathname === "/api/export" && req.method === "GET") {
      const filters = parseFilters(url);
      const format = url.searchParams.get("format") || "markdown";
      const content = exportItems(db, { ...filters, format });
      const ext = format === "json" ? "json" : format === "csv" ? "csv" : "md";
      send(res, 200, content, { "Content-Type": format === "json" ? "application/json" : format === "csv" ? "text/csv" : "text/markdown", "Content-Disposition": `attachment; filename="inboxlens-export.${ext}"` });
      return true;
    }
    if (url.pathname === "/api/seed" && req.method === "POST") {
      const result = ingestItems(db, demoItems());
      send(res, 200, result);
      return true;
    }
    if (url.pathname === "/api/archive-all-read" && req.method === "POST") {
      send(res, 200, archiveAllRead(db));
      return true;
    }
    if (url.pathname === "/api/undo" && req.method === "POST") {
      send(res, 200, undoArchive(db));
      return true;
    }
    const m = url.pathname.match(/^\/api\/items\/([^/]+)\/(archive|restore|star)$/);
    if (m && req.method === "POST") {
      const id = decodeURIComponent(m[1]);
      const action = m[2];
      const item = action === "archive" ? archiveItem(db, id) : action === "restore" ? restoreItem(db, id) : toggleStar(db, id);
      send(res, 200, item);
      return true;
    }
    send(res, 404, { error: "not found" });
    return true;
  } catch (err) {
    send(res, 400, { error: String(err?.message || err) });
    return true;
  }
}

function demoItems() {
  const now = Date.now();
  const iso = (d) => new Date(now - d * 86400000).toISOString();
  return [
    { source: "email", title: "Q3 roadmap review", body: "Please review the attached roadmap before Thursday.", tags: ["work"], created_at: iso(1), external_id: "demo-1" },
    { source: "note", title: "Ideas for the weekend", body: "Trail run, call grandma, finish the book.", tags: ["personal"], created_at: iso(2), external_id: "demo-2" },
    { source: "clipping", title: "Local-first software", body: "A clipped article about local-first apps.", tags: ["reading"], created_at: iso(3), raw_ref: "https://example.com/local-first", external_id: "demo-3" },
    { source: "email", title: "Invoice #1042", body: "Your invoice is attached.", tags: ["billing"], created_at: iso(4), external_id: "demo-4" },
    { source: "note", title: "Books to read", body: "The Design of Everyday Things, Thinking in Systems.", tags: ["reading"], created_at: iso(5), external_id: "demo-5" },
  ];
}

export function createApiServer(port = 5173) {
  return createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (handleApi(req, res, url)) return;
    send(res, 404, "not found");
  });
}

// run directly: `node api-server.mjs`
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.PORT || 4173);
  createApiServer(port).listen(port, () => console.log(`InboxLens API on http://localhost:${port}`));
}
