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
  {
    version: 2,
    name: "create_fts",
    sql: `
      CREATE VIRTUAL TABLE items_fts USING fts5(title, body, content='items', content_rowid='rowid');
      CREATE TRIGGER items_ai AFTER INSERT ON items BEGIN
        INSERT INTO items_fts(rowid, title, body) VALUES (new.rowid, new.title, new.body);
      END;
      CREATE TRIGGER items_ad AFTER DELETE ON items BEGIN
        INSERT INTO items_fts(items_fts, rowid, title, body) VALUES ('delete', old.rowid, old.title, old.body);
      END;
      CREATE TRIGGER items_au AFTER UPDATE ON items BEGIN
        INSERT INTO items_fts(items_fts, rowid, title, body) VALUES ('delete', old.rowid, old.title, old.body);
        INSERT INTO items_fts(rowid, title, body) VALUES (new.rowid, new.title, new.body);
      END;
      INSERT INTO items_fts(rowid, title, body) SELECT rowid, title, body FROM items;
    `,
  },
  {
    version: 3,
    name: "archive_history_and_read",
    sql: `
      ALTER TABLE items ADD COLUMN read INTEGER NOT NULL DEFAULT 0 CHECK (read IN (0,1));
      CREATE TABLE archive_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        action TEXT NOT NULL CHECK (action IN ('archive','restore')),
        previous_archived INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX idx_archive_history_item ON archive_history(item_id);
    `,
  },
];
