import { AppRow, D1Database, MemoryRow, MessageRow, SettingRow, UserRow } from './types';

export function getUtcDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function ensureCoreTables(db: D1Database): Promise<void> {
  try {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))"
      )
      .run();
  } catch {
    // Ignore if already present
  }
}

export async function getOrCreateUser(db: D1Database, chatId: number): Promise<UserRow> {
  const today = getUtcDateString();
  const existing = await db
    .prepare('SELECT * FROM users WHERE chat_id = ?')
    .bind(chatId)
    .first<UserRow>();

  if (existing) {
    const dailyDate = existing.daily_date || '';
    const imageDate = existing.image_date || '';
    if (dailyDate !== today || imageDate !== today) {
      const nextDaily = dailyDate === today ? (existing.daily_count ?? 0) : 0;
      const nextImg = imageDate === today ? (existing.image_count ?? 0) : 0;
      try {
        await db
          .prepare(
            "UPDATE users SET daily_count = ?, daily_date = ?, image_count = ?, image_date = ?, updated_at = datetime('now') WHERE chat_id = ?"
          )
          .bind(nextDaily, today, nextImg, today, chatId)
          .run();
      } catch {
        await db
          .prepare(
            "UPDATE users SET daily_count = ?, daily_date = ?, updated_at = datetime('now') WHERE chat_id = ?"
          )
          .bind(nextDaily, today, chatId)
          .run();
      }
      return {
        ...existing,
        daily_count: nextDaily,
        daily_date: today,
        image_count: nextImg,
        image_date: today,
        is_banned: existing.is_banned ?? 0,
      };
    }
    return {
      ...existing,
      image_count: existing.image_count ?? 0,
      image_date: existing.image_date ?? today,
      is_banned: existing.is_banned ?? 0,
    };
  }

  try {
    await db
      .prepare(
        'INSERT OR IGNORE INTO users (chat_id, daily_count, daily_date, image_count, image_date) VALUES (?, 0, ?, 0, ?)'
      )
      .bind(chatId, today, today)
      .run();
  } catch {
    await db
      .prepare('INSERT OR IGNORE INTO users (chat_id, daily_count, daily_date) VALUES (?, 0, ?)')
      .bind(chatId, today)
      .run();
  }

  const created = await db
    .prepare('SELECT * FROM users WHERE chat_id = ?')
    .bind(chatId)
    .first<UserRow>();

  if (!created) {
    return {
      chat_id: chatId,
      encrypted_key: null,
      model: null,
      daily_count: 0,
      daily_date: today,
      image_count: 0,
      image_date: today,
      is_banned: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
  return {
    ...created,
    image_count: created.image_count ?? 0,
    image_date: created.image_date ?? today,
    is_banned: created.is_banned ?? 0,
  };
}

export async function incrementDailyCount(db: D1Database, chatId: number): Promise<void> {
  const today = getUtcDateString();
  await db
    .prepare(
      "UPDATE users SET daily_count = CASE WHEN daily_date = ? THEN daily_count + 1 ELSE 1 END, daily_date = ?, updated_at = datetime('now') WHERE chat_id = ?"
    )
    .bind(today, today, chatId)
    .run();
}

export async function resetUserDailyCount(db: D1Database, chatId: number): Promise<void> {
  const today = getUtcDateString();
  await db
    .prepare("UPDATE users SET daily_count = 0, daily_date = ?, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(today, chatId)
    .run();
}

export async function incrementImageCount(db: D1Database, chatId: number): Promise<void> {
  const today = getUtcDateString();
  try {
    await db
      .prepare(
        "UPDATE users SET image_count = CASE WHEN image_date = ? THEN image_count + 1 ELSE 1 END, image_date = ?, updated_at = datetime('now') WHERE chat_id = ?"
      )
      .bind(today, today, chatId)
      .run();
  } catch {
    // Ignore if image_count column was not migrated yet
  }
}

export async function saveUserEncryptedKey(db: D1Database, chatId: number, encryptedKey: string): Promise<void> {
  await db
    .prepare("UPDATE users SET encrypted_key = ?, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(encryptedKey, chatId)
    .run();
}

export async function clearUserKey(db: D1Database, chatId: number): Promise<void> {
  await db
    .prepare("UPDATE users SET encrypted_key = NULL, model = NULL, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(chatId)
    .run();
}

export async function updateUserModel(db: D1Database, chatId: number, model: string): Promise<void> {
  await db
    .prepare("UPDATE users SET model = ?, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(model, chatId)
    .run();
}

export async function getRecentMessages(db: D1Database, chatId: number, limit = 12): Promise<MessageRow[]> {
  try {
    const res = await db
      .prepare('SELECT * FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT ?')
      .bind(chatId, limit)
      .all<MessageRow>();
    return (res.results ?? []).reverse();
  } catch {
    return [];
  }
}

export async function appendMessage(
  db: D1Database,
  chatId: number,
  role: 'user' | 'assistant',
  content: string
): Promise<void> {
  await db
    .prepare('INSERT INTO messages (chat_id, role, content) VALUES (?, ?, ?)')
    .bind(chatId, role, content)
    .run();
}

export async function clearMessages(db: D1Database, chatId: number): Promise<void> {
  await db.prepare('DELETE FROM messages WHERE chat_id = ?').bind(chatId).run();
}

export async function listAllUsers(db: D1Database, limit = 100): Promise<UserRow[]> {
  try {
    const res = await db
      .prepare('SELECT * FROM users ORDER BY updated_at DESC LIMIT ?')
      .bind(limit)
      .all<UserRow>();
    return res.results ?? [];
  } catch {
    return [];
  }
}

export async function getAdminStats(db: D1Database): Promise<{
  totalUsers: number;
  activeToday: number;
  byokUsers: number;
  totalApps: number;
}> {
  const today = getUtcDateString();
  const totalRes = await db.prepare('SELECT COUNT(*) as cnt FROM users').first<{ cnt: number }>();
  const activeRes = await db
    .prepare('SELECT COUNT(*) as cnt FROM users WHERE daily_date = ? AND daily_count > 0')
    .bind(today)
    .first<{ cnt: number }>();
  const byokRes = await db
    .prepare('SELECT COUNT(*) as cnt FROM users WHERE encrypted_key IS NOT NULL')
    .first<{ cnt: number }>();
  let totalApps = 0;
  try {
    const appsRes = await db.prepare('SELECT COUNT(*) as cnt FROM apps').first<{ cnt: number }>();
    totalApps = appsRes?.cnt ?? 0;
  } catch {
    totalApps = 0;
  }

  return {
    totalUsers: totalRes?.cnt ?? 0,
    activeToday: activeRes?.cnt ?? 0,
    byokUsers: byokRes?.cnt ?? 0,
    totalApps,
  };
}

export async function saveWebApp(
  db: D1Database,
  id: string,
  chatId: number,
  title: string,
  html: string
): Promise<void> {
  await db
    .prepare('INSERT INTO apps (id, chat_id, title, html) VALUES (?, ?, ?, ?)')
    .bind(id, chatId, title, html)
    .run();
}

export async function getWebApp(db: D1Database, id: string): Promise<AppRow | null> {
  try {
    return await db.prepare('SELECT * FROM apps WHERE id = ?').bind(id).first<AppRow>();
  } catch {
    return null;
  }
}

export async function listUserApps(db: D1Database, chatId: number, limit = 10): Promise<AppRow[]> {
  try {
    const res = await db
      .prepare('SELECT id, chat_id, title, created_at FROM apps WHERE chat_id = ? ORDER BY created_at DESC LIMIT ?')
      .bind(chatId, limit)
      .all<AppRow>();
    return res.results ?? [];
  } catch {
    return [];
  }
}

export async function listAllApps(db: D1Database, limit = 50): Promise<AppRow[]> {
  try {
    const res = await db
      .prepare('SELECT id, chat_id, title, created_at FROM apps ORDER BY created_at DESC LIMIT ?')
      .bind(limit)
      .all<AppRow>();
    return res.results ?? [];
  } catch {
    return [];
  }
}

export async function deleteWebApp(db: D1Database, id: string, chatId: number): Promise<boolean> {
  const info = await db
    .prepare('DELETE FROM apps WHERE id = ? AND chat_id = ?')
    .bind(id, chatId)
    .run();
  return (info.meta?.changes ?? 0) > 0;
}

export async function deleteWebAppById(db: D1Database, id: string): Promise<boolean> {
  const info = await db.prepare('DELETE FROM apps WHERE id = ?').bind(id).run();
  return (info.meta?.changes ?? 0) > 0;
}

export async function saveMemory(db: D1Database, chatId: number, content: string): Promise<number> {
  const res = await db
    .prepare('INSERT INTO memories (chat_id, content) VALUES (?, ?)')
    .bind(chatId, content)
    .run();
  return Number(res.meta?.last_row_id ?? 0);
}

export async function listMemories(db: D1Database, chatId: number, limit = 20): Promise<MemoryRow[]> {
  try {
    const res = await db
      .prepare('SELECT * FROM memories WHERE chat_id = ? ORDER BY id DESC LIMIT ?')
      .bind(chatId, limit)
      .all<MemoryRow>();
    return res.results ?? [];
  } catch {
    return [];
  }
}

export async function listAllMemories(db: D1Database, limit = 100): Promise<MemoryRow[]> {
  try {
    const res = await db
      .prepare('SELECT * FROM memories ORDER BY id DESC LIMIT ?')
      .bind(limit)
      .all<MemoryRow>();
    return res.results ?? [];
  } catch {
    return [];
  }
}

export async function deleteMemory(db: D1Database, id: number, chatId: number): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM memories WHERE id = ? AND chat_id = ?')
    .bind(id, chatId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function deleteMemoryById(db: D1Database, id: number): Promise<boolean> {
  const res = await db.prepare('DELETE FROM memories WHERE id = ?').bind(id).run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function clearAllMemories(db: D1Database, chatId: number): Promise<void> {
  await db.prepare('DELETE FROM memories WHERE chat_id = ?').bind(chatId).run();
}

export async function getDynamicSetting(db: D1Database, key: string): Promise<string | null> {
  try {
    const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<SettingRow>();
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function getAllDynamicSettings(db: D1Database): Promise<Record<string, string>> {
  try {
    const res = await db.prepare('SELECT key, value FROM settings').all<SettingRow>();
    const map: Record<string, string> = {};
    for (const row of res.results ?? []) {
      map[row.key] = row.value;
    }
    return map;
  } catch {
    return {};
  }
}

export async function setDynamicSetting(db: D1Database, key: string, value: string): Promise<void> {
  await ensureCoreTables(db);
  await db
    .prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
    )
    .bind(key, value)
    .run();
}

export async function deleteDynamicSetting(db: D1Database, key: string): Promise<void> {
  try {
    await db.prepare('DELETE FROM settings WHERE key = ?').bind(key).run();
  } catch {
    // ignore
  }
}

export async function setUserBanned(db: D1Database, chatId: number, banned: boolean): Promise<void> {
  await db
    .prepare("UPDATE users SET is_banned = ?, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(banned ? 1 : 0, chatId)
    .run();
}
