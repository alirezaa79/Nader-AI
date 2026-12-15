-- Incremental D1 Migrations Guide (for upgrading from earlier phases)

-- [Phase 2] Interactive Web App & Game Builder
CREATE TABLE IF NOT EXISTS apps (
  id TEXT PRIMARY KEY,
  chat_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_apps_chat_created ON apps (chat_id, created_at DESC);

-- [Phase 3] Multimodal Image Quota Tracking
ALTER TABLE users ADD COLUMN image_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN image_date TEXT NOT NULL DEFAULT '';

-- [Phase 4] Persistent Long-Term Memory
CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_memories_chat_id ON memories (chat_id, id DESC);

-- [Phase 5] Dynamic Admin Settings & User Ban Support
ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
