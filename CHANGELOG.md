# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-11-29

First public release.

### Added
- Unified local inbox for email (mbox/IMAP), plain-text notes, and web clippings (URL + title + excerpt)
- Full-text search (SQLite FTS5) with filters by source, tag, archived, starred, and date range
- One-click archive/restore with undo and archive-all-read
- One-click export to Markdown / JSON / CSV with date-range and tag filters
- Tags, folders, starred/pinned items, and keyboard shortcuts (`a` archive, `s` star, `/` search, `e` export, `u` undo)
- Local-first storage in a single SQLite file — zero external services
- Local web UI (Vite + vanilla TypeScript) with a localhost API server
- CLI (`inboxlens`) for scripting and agent access: list, search, archive, restore, star, read, archive-all-read, undo, export, ingest, sync
- MCP server (`inboxlens-mcp`) exposing list/search/archive/export/star tools over stdio
- Background sync and sha256 dedupe so re-imports never duplicate
- Framework-free `@inboxlens/core` package for plugin integration
