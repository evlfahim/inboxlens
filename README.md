# InboxLens

Local-first triage inbox that unifies **email** (mbox/IMAP), **notes**, and **web clippings** into one searchable queue with one-click archive and export. Everything lives in a local SQLite database — no external services, nothing leaves your machine.

## Quick start

Requires Node.js >= 22.

```sh
npm install
npm run build
npm test
```

Run the web UI (localhost):

```sh
npm run dev        # Vite dev server on http://localhost:5173 (API via middleware)
# or, after build:
npm run serve --workspace packages/web   # standalone API server on :4173
```

Seed demo data from the UI (button in the header) or via CLI:

```sh
npx inboxlens ingest packages/core/test/fixtures/sample.note.txt
npx inboxlens list
```

## CLI

The `inboxlens` bin is built from `packages/cli`. Global flag `--db <path>` or env var `INBOXLENS_DB` (default `./inboxlens.db`).

```sh
inboxlens list [--source email,note,clipping] [--tag t] [--archived true|false]
               [--starred true|false] [--from YYYY-MM-DD] [--to YYYY-MM-DD]
               [--limit n] [--offset n] [--json]
inboxlens search <query> [filters...] [--json]
inboxlens archive <id-prefix>
inboxlens restore <id-prefix>
inboxlens star <id-prefix>
inboxlens read <id-prefix> [--unread]
inboxlens archive-all-read
inboxlens undo
inboxlens export [--format markdown|json|csv] [--out file] [filters...]
inboxlens ingest <file.mbox|.txt|.json>
inboxlens sync <file-or-directory>
```

IDs may be unique prefixes. `sync` walks a directory tree (`.mbox`, `.json`, `.txt`, `.md`) and is idempotent — re-imports are skipped via a sha256 dedupe hash.

## Web UI

`packages/web` is a Vite + vanilla TypeScript SPA backed by a local API server (`api-server.mjs`) that wraps `@inboxlens/core` over SQLite.

- List, full-text search bar, filters (source / tag / archived / starred / date range)
- One-click archive/restore, star, archive-all-read, undo, export (Markdown/JSON/CSV)
- Keyboard shortcuts: `↑↓`/`j`/`k` move selection, `a` archive/restore, `s` star, `/` focus search, `e` export, `u` undo

Dev mode: `npm run dev` (Vite on :5173, API served as middleware). Production-ish: `npm run serve --workspace packages/web` (standalone API on :4173).

## MCP server

`@inboxlens/mcp` exposes the inbox over stdio via the Model Context Protocol.

```sh
npx inboxlens-mcp            # stdio transport; INBOXLENS_DB selects the database
```

Tools: `list`, `search`, `archive` (archive/restore), `export` (markdown/json/csv), `star`. All tools accept filters (`query`, `source`, `tag`, `archived`, `starred`, `from`, `to`, `limit`, `offset`); `archive`/`star` accept an id or unique prefix.

Example client config (any MCP-compatible client):

```json
{
  "mcpServers": {
    "inboxlens": {
      "command": "npx",
      "args": ["inboxlens-mcp"],
      "env": { "INBOXLENS_DB": "/path/to/inboxlens.db" }
    }
  }
}
```

## Plugin integration

Core logic (ingest, search, archive, export, sync) lives in the framework-free `@inboxlens/core` package with no UI imports.

**Import core directly:**

```ts
import { openDatabase, searchItems, exportItems, ingestItems, parseNote } from "@inboxlens/core";

const db = openDatabase("./inboxlens.db");
ingestItems(db, [parseNote("hello world", "note.txt")]);
const items = searchItems(db, { query: "hello", archived: false });
const md = exportItems(db, { format: "markdown" });
db.close();
```

**Or run the MCP server** (`npx inboxlens-mcp`) and register it in any MCP-compatible client (Claude Desktop, VS Code extensions, Electron apps, etc.).

## Architecture

```
packages/
  core/   @inboxlens/core — framework-free logic (SQLite via better-sqlite3, FTS5 search)
  web/    @inboxlens/web  — Vite + vanilla TS SPA + local API server (thin adapter)
  cli/    @inboxlens/cli  — `inboxlens` bin (commander) over core
  mcp/    @inboxlens/mcp  — MCP stdio server over core
```

- `core` owns the schema (`items` table + FTS5 index + `archive_history`), migrations, ingest adapters (mbox, IMAP, notes, clippings), search/filters, archive/undo, export, and idempotent sync.
- `web`, `cli`, and `mcp` are thin adapters over core; none contain business logic.
- Storage is a single SQLite file (default `./inboxlens.db`); set `INBOXLENS_DB` to relocate it.
- Dedupe: each item carries a sha256 `dedupe_hash` of `source + external_id + title + body`; re-ingests are skipped.

## Development

```sh
npm test          # vitest across all workspaces
npm run build     # build core lib, web bundle, CLI bin, MCP server
```

Tests use temp databases/files under the OS temp folder and clean up after themselves.
