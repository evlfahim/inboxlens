export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "create_items",
    sql: `
      CREATE TABLE items (
        id TEXT PRIMARY KEY,
        source TEXT NOT NULL CHECK (source IN ('email','note','clipping')),
        title TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        tags TEXT NOT NULL DEFAULT '[]',
        starred INTEGER NOT NULL DEFAULT 0 CHECK (starred IN (0,1)),
        archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
        created_at TEXT NOT NULL,
        raw_ref TEXT,
        external_id TEXT,
        dedupe_hash TEXT
      );
      CREATE INDEX idx_items_source ON items(source);
      CREATE INDEX idx_items_archived ON items(archived);
      CREATE INDEX idx_items_created_at ON items(created_at);
      CREATE UNIQUE INDEX idx_items_dedupe ON items(dedupe_hash) WHERE dedupe_hash IS NOT NULL;
    `,
  },
];
