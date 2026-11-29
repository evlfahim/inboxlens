# InboxLens

> A local-first triage inbox that unifies email, notes, and web clippings into one searchable queue with one-click archive and export, so nothing leaves your machine.

Task: InboxLens: local-first inbox triage for email/notes/clippings with one-click archive and export; better than generic inbox tools by keeping everything local and searchable #productivity #web #desktop _(idea from Jarvis)_

## Why it is better than what exists
- Pizza Bot (inbox for AI work, not personal email/notes/clippings)
- OpenMessage (messaging-only, no notes/clippings or export)
- Paperweight (privacy scan, not a daily triage inbox)
- Forge (maintainer console, not personal inbox)
- void (CLI aggregator, not a local-first searchable triage UI)

## Features
- Unified local inbox: email (IMAP/mbox), notes, and clippings in one stream
- Full-text search across all sources with filters by source/tag/date
- One-click archive/restore with undo and archive-all-read
- One-click export to Markdown/JSON/CSV with date-range and tag filters
- Tags, folders, and starred/pinned items with keyboard shortcuts
- Local-first storage (SQLite) with zero external services and optional MCP/plugin interface
- Local web UI (localhost) plus CLI for scripting and agent access
- Background sync and dedupe so re-imports never duplicate

## Stack
TypeScript + Node.js (>=22), SQLite (better-sqlite3), localhost web UI (vanilla TS + Vite), CLI via commander, MCP server via @modelcontextprotocol/sdk

## Becoming a plugin
Core logic (ingest, search, archive, export) lives in a framework-free `core` package with no UI imports; the web UI, CLI, and MCP server are thin adapters over it. Wrap as a plugin by importing `@inboxlens/core` (or exposing the MCP server) and registering it in any MCP-compatible client or Electron/VS Code extension.

## Steps
- [x] 1. Scaffold pnpm/npm workspace (core, web, cli, mcp) with TypeScript and vitest; run `npm test` to confirm the harness passes
- [x] 2. Define the item schema (id, source, title, body, tags, starred, archived, created_at, raw_ref) and create the SQLite migration in core; test schema creation
- [x] 3. Implement ingest adapters for mbox/IMAP email, plain-text notes, and clippings (URL+title+excerpt) into core; test with fixture files
- [ ] 4. Implement full-text search (SQLite FTS5) and filters (source, tag, archived, date range) in core; test search/filter queries
- [ ] 5. Implement archive/restore/undo and archive-all-read in core; test state transitions
- [ ] 6. Implement export to Markdown/JSON/CSV with filters in core; test exported output against fixtures
- [ ] 7. Build the localhost web UI (Vite + vanilla TS): list, search bar, filters, one-click archive, export button; run dev server and verify in browser
- [ ] 8. Build the CLI (`inboxlens list/search/archive/export`) over core; test each command against a temp database
- [ ] 9. Add dedupe on re-ingest (hash of source+external id) and a `sync` command; test idempotent import
- [ ] 10. Add keyboard shortcuts (a=archive, s=star, /=search, e=export) and a keyboard-driven archive flow; test via UI smoke check
- [ ] 11. Add MCP server exposing list/search/archive/export tools over stdio; test with an MCP client or direct tool call
- [ ] 12. Add packaging: `npm run build` producing core lib + web bundle + CLI bin; verify `npx inboxlens` runs
- [ ] 13. Write README with quick start, CLI/UI/MCP usage, plugin integration (import core or run MCP server), and architecture notes
