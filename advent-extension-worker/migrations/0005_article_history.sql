CREATE TABLE IF NOT EXISTS extension_article_history (
 entry_id TEXT NOT NULL REFERENCES extension_entries(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL,
 operation_id TEXT NOT NULL,
 title TEXT NOT NULL,
 url TEXT NOT NULL,
 saved_at INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY (entry_id, revision)
) WITHOUT ROWID;
