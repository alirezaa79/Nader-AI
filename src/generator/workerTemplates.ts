import { GeneratedFile, PhaseNumber, WorkerConfig } from '../types/studio';
import { generatePanelTs } from './panelTemplate';

function buildWranglerJsonc(phase: PhaseNumber, config: WorkerConfig): string {
  const aiBlock = phase >= 3
    ? `,\n  "ai": {\n    "binding": "AI"\n  }`
    : '';

  return `{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "${config.workerName || 'telegram-agent-worker'}",
  "main": "src/index.ts",
  "compatibility_date": "2026-03-01",
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "telegram_agent_db",
      "database_id": "REPLACE_WITH_YOUR_D1_DATABASE_ID"
    }
  ]${aiBlock},
  "vars": {
    "DEFAULT_MODEL": "${config.defaultModel || 'openrouter/free'}",
    "FREE_DAILY_LIMIT": "${config.freeDailyLimit || 15}"${phase >= 3 ? `,\n    "FREE_IMAGE_LIMIT": "${config.freeImageLimit || 3}"` : ''}
  }
}
`;
}

function buildSchemaSql(phase: PhaseNumber): string {
  const userImageCols = phase >= 3
    ? `,\n  image_count INTEGER NOT NULL DEFAULT 0,\n  image_date TEXT NOT NULL DEFAULT ''`
    : '';
  const userBanCol = phase >= 5
    ? `,\n  is_banned INTEGER NOT NULL DEFAULT 0`
    : '';

  let sql = `-- Cloudflare D1 Schema (Phase ${phase})
CREATE TABLE IF NOT EXISTS users (
  chat_id INTEGER PRIMARY KEY,
  encrypted_key TEXT,
  model TEXT,
  daily_count INTEGER NOT NULL DEFAULT 0,
  daily_date TEXT NOT NULL DEFAULT ''${userImageCols}${userBanCol},
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_messages_chat_created
  ON messages (chat_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_users_daily_date
  ON users (daily_date);
`;

  if (phase >= 2) {
    sql += `
CREATE TABLE IF NOT EXISTS apps (
  id TEXT PRIMARY KEY,
  chat_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_apps_chat_created
  ON apps (chat_id, created_at DESC);
`;
  }

  if (phase >= 4) {
    sql += `
CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_memories_chat_id
  ON memories (chat_id, id DESC);
`;
  }

  if (phase >= 5) {
    sql += `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;
  }

  return sql;
}

function buildMigrationsSql(phase: PhaseNumber): string {
  const sections: string[] = [
    `-- Incremental D1 Migrations Guide\n-- Run only the section matching your upgrade step via: npx wrangler d1 execute telegram_agent_db --remote --file=migrations.sql`,
  ];

  if (phase >= 2) {
    sections.push(`-- [Phase 2] Interactive Web App & Game Builder
CREATE TABLE IF NOT EXISTS apps (
  id TEXT PRIMARY KEY,
  chat_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_apps_chat_created ON apps (chat_id, created_at DESC);`);
  }

  if (phase >= 3) {
    sections.push(`-- [Phase 3] Multimodal Image Quota Tracking
ALTER TABLE users ADD COLUMN image_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN image_date TEXT NOT NULL DEFAULT '';`);
  }

  if (phase >= 4) {
    sections.push(`-- [Phase 4] Persistent Long-Term Memory
CREATE TABLE IF NOT EXISTS memories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_memories_chat_id ON memories (chat_id, id DESC);`);
  }

  if (phase >= 5) {
    sections.push(`-- [Phase 5] Dynamic Admin Settings & User Ban Support
ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
  }

  return sections.join('\n\n') + '\n';
}

function buildTypesTs(phase: PhaseNumber): string {
  return `export interface Env {
  DB: D1Database;${phase >= 3 ? '\n  AI: Ai;' : ''}
  BOT_TOKEN: string;
  BOT_SECRET: string;
  DEFAULT_OPENROUTER_KEY: string;
  ENCRYPTION_SECRET: string;
  ADMIN_ID: string;${phase >= 4 ? '\n  TAVILY_API_KEY?: string;' : ''}
  DEFAULT_MODEL: string;
  FREE_DAILY_LIMIT: string;${phase >= 3 ? '\n  FREE_IMAGE_LIMIT?: string;' : ''}
}

export interface UserRow {
  chat_id: number;
  encrypted_key: string | null;
  model: string | null;
  daily_count: number;
  daily_date: string;${phase >= 3 ? '\n  image_count: number;\n  image_date: string;' : ''}${phase >= 5 ? '\n  is_banned: number;' : ''}
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: number;
  chat_id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}
${phase >= 2 ? `
export interface AppRow {
  id: string;
  chat_id: number;
  title: string;
  html: string;
  created_at: string;
}
` : ''}${phase >= 4 ? `
export interface MemoryRow {
  id: number;
  chat_id: number;
  content: string;
  created_at: string;
}
` : ''}${phase >= 5 ? `
export interface SettingRow {
  key: string;
  value: string;
  updated_at: string;
}
` : ''}
export interface TelegramInlineButton {
  text: string;
  callback_data?: string;
  url?: string;${phase >= 2 ? '\n  web_app?: { url: string };' : ''}
}

export interface TelegramMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: { id: number; first_name?: string; username?: string };
  text?: string;
  caption?: string;${phase >= 3 ? `
  photo?: Array<{ file_id: string; width: number; height: number; file_size?: number }>;
  voice?: { file_id: string; duration: number; mime_type?: string; file_size?: number };
  audio?: { file_id: string; duration: number; mime_type?: string; file_size?: number };` : ''}
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: {
    id: string;
    from: { id: number; first_name?: string };
    message?: TelegramMessage;
    data?: string;
  };
}

export type OpenRouterContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | OpenRouterContentPart[] | null;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
  name?: string;
}

export interface ToolContext {
  env: Env;
  chatId: number;
  workerOrigin: string;
  isAdmin: boolean;
  isByok: boolean;${phase >= 2 ? '\n  createdApps: Array<{ id: string; title: string; url: string }>;' : ''}
}
`;
}

function buildCryptoTs(phase: PhaseNumber): string {
  const initDataFn = phase >= 5
    ? `
export async function verifyTelegramInitData(
  initData: string,
  botToken: string
): Promise<{ valid: boolean; userId: number | null }> {
  if (!initData || !botToken) return { valid: false, userId: null };
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return { valid: false, userId: null };

  params.delete('hash');
  const entries = Array.from(params.entries()).sort(([a], [b]) => a.localeCompare(b));
  const dataCheckString = entries.map(([k, v]) => \`\${k}=\${v}\`).join('\\n');

  const encoder = new TextEncoder();
  const secretKeyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode('WebAppData'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const secretKey = await crypto.subtle.sign('HMAC', secretKeyMaterial, encoder.encode(botToken));

  const hmacKey = await crypto.subtle.importKey(
    'raw',
    secretKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(dataCheckString));
  const hexSignature = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (hexSignature !== hash) {
    return { valid: false, userId: null };
  }

  const userRaw = params.get('user');
  if (!userRaw) return { valid: false, userId: null };
  try {
    const userObj = JSON.parse(userRaw) as { id?: number };
    return { valid: typeof userObj.id === 'number', userId: userObj.id ?? null };
  } catch {
    return { valid: false, userId: null };
  }
}
`
    : '';

  return `const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function deriveAesKey(secret: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encryptSecret(plainText: string, secret: string): Promise<string> {
  const key = await deriveAesKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(plainText)
  );
  return \`\${toBase64(iv)}:\${toBase64(new Uint8Array(encrypted))}\`;
}

export async function decryptSecret(cipherText: string, secret: string): Promise<string> {
  const [ivB64, dataB64] = cipherText.split(':');
  if (!ivB64 || !dataB64) throw new Error('Invalid encrypted secret format');
  const key = await deriveAesKey(secret);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(ivB64) },
    key,
    fromBase64(dataB64)
  );
  return decoder.decode(decrypted);
}

export function maskApiKey(key: string): string {
  if (key.length <= 12) return 'sk-or-***';
  return \`\${key.slice(0, 8)}...\${key.slice(-4)}\`;
}
${initDataFn}`;
}

function buildDbTs(phase: PhaseNumber): string {
  return `import { ${
    [
      'MessageRow',
      'UserRow',
      phase >= 2 ? 'AppRow' : '',
      phase >= 4 ? 'MemoryRow' : '',
      phase >= 5 ? 'SettingRow' : '',
    ]
      .filter(Boolean)
      .join(', ')
  } } from './types';

export function getUtcDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getOrCreateUser(db: D1Database, chatId: number): Promise<UserRow> {
  const existing = await db
    .prepare('SELECT * FROM users WHERE chat_id = ?')
    .bind(chatId)
    .first<UserRow>();
  if (existing) {
    const today = getUtcDateString();
    if (existing.daily_date !== today${phase >= 3 ? ' || existing.image_date !== today' : ''}) {
      const nextDaily = existing.daily_date === today ? existing.daily_count : 0;
      ${
        phase >= 3
          ? `const nextImg = existing.image_date === today ? existing.image_count : 0;
      await db
        .prepare("UPDATE users SET daily_count = ?, daily_date = ?, image_count = ?, image_date = ?, updated_at = datetime('now') WHERE chat_id = ?")
        .bind(nextDaily, today, nextImg, today, chatId)
        .run();
      return { ...existing, daily_count: nextDaily, daily_date: today, image_count: nextImg, image_date: today };`
          : `await db
        .prepare("UPDATE users SET daily_count = 0, daily_date = ?, updated_at = datetime('now') WHERE chat_id = ?")
        .bind(today, chatId)
        .run();
      return { ...existing, daily_count: 0, daily_date: today };`
      }
    }
    return existing;
  }

  const today = getUtcDateString();
  await db
    .prepare('INSERT INTO users (chat_id, daily_count, daily_date${phase >= 3 ? ', image_count, image_date' : ''}) VALUES (?, 0, ?${phase >= 3 ? ', 0, ?' : ''})')
    .bind(chatId, today${phase >= 3 ? ', today' : ''})
    .run();

  const created = await db
    .prepare('SELECT * FROM users WHERE chat_id = ?')
    .bind(chatId)
    .first<UserRow>();
  if (!created) throw new Error('Failed to create user');
  return created;
}

export async function incrementDailyCount(db: D1Database, chatId: number): Promise<void> {
  const today = getUtcDateString();
  await db
    .prepare("UPDATE users SET daily_count = CASE WHEN daily_date = ? THEN daily_count + 1 ELSE 1 END, daily_date = ?, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(today, today, chatId)
    .run();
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
  const res = await db
    .prepare('SELECT * FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT ?')
    .bind(chatId, limit)
    .all<MessageRow>();
  return (res.results ?? []).reverse();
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

export async function getAdminStats(db: D1Database): Promise<{
  totalUsers: number;
  activeToday: number;
  byokUsers: number;${phase >= 2 ? '\n  totalApps: number;' : ''}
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
  ${
    phase >= 2
      ? `const appsRes = await db.prepare('SELECT COUNT(*) as cnt FROM apps').first<{ cnt: number }>();`
      : ''
  }
  return {
    totalUsers: totalRes?.cnt ?? 0,
    activeToday: activeRes?.cnt ?? 0,
    byokUsers: byokRes?.cnt ?? 0,${phase >= 2 ? '\n    totalApps: appsRes?.cnt ?? 0,' : ''}
  };
}
${phase >= 2 ? `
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
  return await db.prepare('SELECT * FROM apps WHERE id = ?').bind(id).first<AppRow>();
}

export async function listUserApps(db: D1Database, chatId: number, limit = 10): Promise<AppRow[]> {
  const res = await db
    .prepare('SELECT id, chat_id, title, created_at FROM apps WHERE chat_id = ? ORDER BY created_at DESC LIMIT ?')
    .bind(chatId, limit)
    .all<AppRow>();
  return res.results ?? [];
}

export async function deleteWebApp(db: D1Database, id: string, chatId: number): Promise<boolean> {
  const info = await db
    .prepare('DELETE FROM apps WHERE id = ? AND chat_id = ?')
    .bind(id, chatId)
    .run();
  return (info.meta?.changes ?? 0) > 0;
}
` : ''}${phase >= 3 ? `
export async function incrementImageCount(db: D1Database, chatId: number): Promise<void> {
  const today = getUtcDateString();
  await db
    .prepare("UPDATE users SET image_count = CASE WHEN image_date = ? THEN image_count + 1 ELSE 1 END, image_date = ?, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(today, today, chatId)
    .run();
}
` : ''}${phase >= 4 ? `
export async function saveMemory(db: D1Database, chatId: number, content: string): Promise<number> {
  const res = await db
    .prepare('INSERT INTO memories (chat_id, content) VALUES (?, ?)')
    .bind(chatId, content)
    .run();
  return Number(res.meta?.last_row_id ?? 0);
}

export async function listMemories(db: D1Database, chatId: number, limit = 20): Promise<MemoryRow[]> {
  const res = await db
    .prepare('SELECT * FROM memories WHERE chat_id = ? ORDER BY id DESC LIMIT ?')
    .bind(chatId, limit)
    .all<MemoryRow>();
  return res.results ?? [];
}

export async function deleteMemory(db: D1Database, id: number, chatId: number): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM memories WHERE id = ? AND chat_id = ?')
    .bind(id, chatId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function clearAllMemories(db: D1Database, chatId: number): Promise<void> {
  await db.prepare('DELETE FROM memories WHERE chat_id = ?').bind(chatId).run();
}
` : ''}${phase >= 5 ? `
export async function getDynamicSetting(db: D1Database, key: string): Promise<string | null> {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<SettingRow>();
  return row?.value ?? null;
}

export async function setDynamicSetting(db: D1Database, key: string, value: string): Promise<void> {
  await db
    .prepare("INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')")
    .bind(key, value)
    .run();
}

export async function setUserBanned(db: D1Database, chatId: number, banned: boolean): Promise<void> {
  await db
    .prepare("UPDATE users SET is_banned = ?, updated_at = datetime('now') WHERE chat_id = ?")
    .bind(banned ? 1 : 0, chatId)
    .run();
}
` : ''}`;
}

function buildTelegramTs(phase: PhaseNumber): string {
  return `import { TelegramInlineButton } from './types';

function apiUrl(token: string, method: string): string {
  return \`https://api.telegram.org/bot\${token}/\${method}\`;
}

export function splitTelegramMessage(text: string, maxLength = 4000): string[] {
  if (text.length <= maxLength) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLength) {
    let cut = remaining.lastIndexOf('\\n', maxLength);
    if (cut < maxLength * 0.5) cut = remaining.lastIndexOf(' ', maxLength);
    if (cut <= 0) cut = maxLength;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining.length > 0) chunks.push(remaining);
  return chunks;
}

export function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export async function sendMessage(
  token: string,
  chatId: number,
  text: string,
  options?: {
    parseMode?: 'HTML' | 'Markdown';
    inlineKeyboard?: TelegramInlineButton[][];
  }
): Promise<void> {
  const chunks = splitTelegramMessage(text, 4000);
  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text: chunks[i],
      disable_web_page_preview: true,
    };
    if (options?.parseMode) payload.parse_mode = options.parseMode;
    if (isLast && options?.inlineKeyboard?.length) {
      payload.reply_markup = { inline_keyboard: options.inlineKeyboard };
    }

    const res = await fetch(apiUrl(token, 'sendMessage'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok && options?.parseMode) {
      delete payload.parse_mode;
      payload.text = stripHtmlTags(chunks[i]);
      await fetch(apiUrl(token, 'sendMessage'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
  }
}

export async function deleteMessage(token: string, chatId: number, messageId: number): Promise<void> {
  await fetch(apiUrl(token, 'deleteMessage'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
  }).catch(() => undefined);
}

export async function sendChatAction(
  token: string,
  chatId: number,
  action: 'typing' | 'upload_photo' = 'typing'
): Promise<void> {
  await fetch(apiUrl(token, 'sendChatAction'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, action }),
  }).catch(() => undefined);
}

export async function answerCallbackQuery(
  token: string,
  callbackQueryId: string,
  text?: string
): Promise<void> {
  await fetch(apiUrl(token, 'answerCallbackQuery'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
  }).catch(() => undefined);
}
${phase >= 3 ? `
export async function getTelegramFileBytes(
  token: string,
  fileId: string,
  maxBytes = 4 * 1024 * 1024
): Promise<{ bytes: Uint8Array; filePath: string }> {
  const metaRes = await fetch(apiUrl(token, 'getFile'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId }),
  });
  const metaJson = (await metaRes.json()) as {
    ok: boolean;
    result?: { file_path?: string; file_size?: number };
  };
  if (!metaJson.ok || !metaJson.result?.file_path) {
    throw new Error('Could not resolve Telegram file path');
  }
  if (metaJson.result.file_size && metaJson.result.file_size > maxBytes) {
    throw new Error('File exceeds maximum allowed size');
  }

  const fileRes = await fetch(\`https://api.telegram.org/file/bot\${token}/\${metaJson.result.file_path}\`);
  if (!fileRes.ok) throw new Error('Failed to download Telegram file');
  const buf = await fileRes.arrayBuffer();
  if (buf.byteLength > maxBytes) {
    throw new Error('Downloaded file exceeds maximum allowed size');
  }
  return { bytes: new Uint8Array(buf), filePath: metaJson.result.file_path };
}

export async function sendPhotoBytes(
  token: string,
  chatId: number,
  bytes: Uint8Array,
  caption?: string
): Promise<void> {
  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('photo', new Blob([bytes], { type: 'image/png' }), 'generated.png');
  if (caption) form.append('caption', caption.slice(0, 1000));

  const res = await fetch(apiUrl(token, 'sendPhoto'), {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(\`Telegram sendPhoto failed: \${res.status}\`);
  }
}
` : ''}`;
}

function buildToolsIndexTs(phase: PhaseNumber, config: WorkerConfig): string {
  const imports: string[] = [`import { ToolContext } from '../types';`];
  if (phase >= 2) imports.push(`import { saveWebApp } from '../db';`);
  if (phase >= 3) imports.push(`import { getOrCreateUser, incrementImageCount } from '../db';\nimport { sendChatAction, sendPhotoBytes } from '../telegram';`);
  if (phase >= 4) imports.push(`import { deleteMemory, saveMemory } from '../db';`);

  const helperFns: string[] = [];
  if (phase >= 2) {
    helperFns.push(`function generateShortId(length = 8): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}`);
  }

  if (phase >= 4) {
    helperFns.push(`function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^10\\./.test(host) || /^192\\.168\\./.test(host) || /^169\\.254\\./.test(host)) return true;
  if (/^172\\.(1[6-9]|2[0-9]|3[0-1])\\./.test(host)) return true;
  return false;
}

function htmlToReadableText(html: string): string {
  return html
    .replace(/<script[\\s\\S]*?<\\/script>/gi, ' ')
    .replace(/<style[\\s\\S]*?<\\/style>/gi, ' ')
    .replace(/<noscript[\\s\\S]*?<\\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\\s+/g, ' ')
    .trim();
}`);
  }

  const toolSchemas: string[] = [
    `  {
    type: 'function',
    function: {
      name: 'get_current_time',
      description: 'Returns the current UTC and Tehran (Asia/Tehran) date and time.',
      parameters: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  }`,
  ];

  if (phase >= 2) {
    toolSchemas.push(`  {
    type: 'function',
    function: {
      name: 'create_web_app',
      description: 'Creates and hosts a complete, mobile-friendly single-file HTML/CSS/JS interactive web app or game with RTL Persian support when appropriate.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short Persian or English title for the web app' },
          html: { type: 'string', description: 'Complete self-contained <!doctype html> document with inline <style> and <script>' },
        },
        required: ['title', 'html'],
      },
    },
  }`);
  }

  if (phase >= 3) {
    toolSchemas.push(`  {
    type: 'function',
    function: {
      name: 'generate_image',
      description: 'Generates an image using Flux 1 Schnell and sends it directly to the user in Telegram. Always translate Persian requests into a rich English prompt.',
      parameters: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: 'Detailed English image generation prompt' },
        },
        required: ['prompt'],
      },
    },
  }`);
  }

  if (phase >= 4) {
    toolSchemas.push(`  {
    type: 'function',
    function: {
      name: 'save_memory',
      description: 'Saves an important long-term fact or preference about the user to persistent D1 memory.',
      parameters: {
        type: 'object',
        properties: {
          fact: { type: 'string', description: 'Concise fact to remember about the user' },
        },
        required: ['fact'],
      },
    },
  }`,
    `  {
    type: 'function',
    function: {
      name: 'delete_memory',
      description: 'Deletes a previously saved long-term memory entry by its numeric ID.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'number', description: 'Numeric ID of the memory to delete' },
        },
        required: ['id'],
      },
    },
  }`,
    `  {
    type: 'function',
    function: {
      name: 'fetch_webpage',
      description: 'Fetches a public http/https webpage and extracts readable text (up to 8000 characters) for summarization or Q&A.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Public http or https URL to read' },
        },
        required: ['url'],
      },
    },
  }`);
  }

  const tavilyCondition = phase >= 4
    ? `  if (env.TAVILY_API_KEY) {
    tools.push({
      type: 'function',
      function: {
        name: 'web_search',
        description: 'Searches the live web for up-to-date facts, news, or documentation using Tavily.',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query string' },
          },
          required: ['query'],
        },
      },
    });
  }`
    : '';

  const caseHandlers: string[] = [
    `    case 'get_current_time': {
      const now = new Date();
      const tehran = new Intl.DateTimeFormat('fa-IR', {
        timeZone: 'Asia/Tehran',
        dateStyle: 'full',
        timeStyle: 'medium',
      }).format(now);
      return JSON.stringify({ utc: now.toISOString(), tehran });
    }`,
  ];

  if (phase >= 2) {
    caseHandlers.push(`    case 'create_web_app': {
      const title = String(args.title || 'وب‌اپ تعاملی').slice(0, 80);
      const html = String(args.html || '');
      if (!html.includes('<html') && !html.includes('<!doctype') && !html.includes('<!DOCTYPE')) {
        return JSON.stringify({ error: 'HTML document must be complete and self-contained.' });
      }
      const id = generateShortId(8);
      await saveWebApp(ctx.env.DB, id, ctx.chatId, title, html);
      const appUrl = \`\${ctx.workerOrigin}/app/\${id}\`;
      ctx.createdApps.push({ id, title, url: appUrl });
      return JSON.stringify({ ok: true, id, title, url: appUrl });
    }`);
  }

  if (phase >= 3) {
    caseHandlers.push(`    case 'generate_image': {
      const user = await getOrCreateUser(ctx.env.DB, ctx.chatId);
      const imageLimit = Number(ctx.env.FREE_IMAGE_LIMIT || '${config.freeImageLimit || 3}');
      if (!ctx.isAdmin && !ctx.isByok && user.image_count >= imageLimit) {
        return JSON.stringify({
          error: \`سهمیه روزانه ساخت تصویر رایگان (\${imageLimit} تصویر) به پایان رسیده است.\`,
        });
      }
      const prompt = String(args.prompt || '').trim();
      if (!prompt) return JSON.stringify({ error: 'Empty image prompt' });

      await sendChatAction(ctx.env.BOT_TOKEN, ctx.chatId, 'upload_photo');
      const aiResult = (await ctx.env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
        prompt,
      })) as { image?: string };

      if (!aiResult?.image) {
        return JSON.stringify({ error: 'Image generation failed in Workers AI' });
      }
      const bin = atob(aiResult.image);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

      await sendPhotoBytes(ctx.env.BOT_TOKEN, ctx.chatId, bytes, 'تصویر ساخته‌شده با Flux');
      if (!ctx.isAdmin && !ctx.isByok) {
        await incrementImageCount(ctx.env.DB, ctx.chatId);
      }
      return JSON.stringify({ ok: true, delivered_to_telegram: true });
    }`);
  }

  if (phase >= 4) {
    caseHandlers.push(`    case 'save_memory': {
      const fact = String(args.fact || '').trim().slice(0, 300);
      if (!fact) return JSON.stringify({ error: 'Fact cannot be empty' });
      const id = await saveMemory(ctx.env.DB, ctx.chatId, fact);
      return JSON.stringify({ ok: true, id, fact });
    }`,
    `    case 'delete_memory': {
      const id = Number(args.id);
      if (!id) return JSON.stringify({ error: 'Invalid memory id' });
      const deleted = await deleteMemory(ctx.env.DB, id, ctx.chatId);
      return JSON.stringify({ ok: deleted, id });
    }`,
    `    case 'fetch_webpage': {
      const rawUrl = String(args.url || '').trim();
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return JSON.stringify({ error: 'Invalid URL' });
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return JSON.stringify({ error: 'Only http and https URLs are allowed' });
      }
      if (isPrivateOrLocalHostname(parsed.hostname)) {
        return JSON.stringify({ error: 'Access to local or private network addresses is blocked' });
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(parsed.toString(), {
          signal: controller.signal,
          headers: { 'User-Agent': 'CloudflareTelegramAgent/1.0' },
        });
        const html = await res.text();
        const text = htmlToReadableText(html).slice(0, 8000);
        return JSON.stringify({ url: parsed.toString(), status: res.status, text });
      } finally {
        clearTimeout(timeout);
      }
    }`,
    `    case 'web_search': {
      if (!ctx.env.TAVILY_API_KEY) {
        return JSON.stringify({ error: 'Tavily API key is not configured' });
      }
      const query = String(args.query || '').trim();
      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: ctx.env.TAVILY_API_KEY,
          query,
          max_results: 5,
        }),
      });
      const data = await res.json();
      return JSON.stringify(data);
    }`);
  }

  return `${imports.join('\n')}

export interface OpenRouterTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

${helperFns.join('\n\n')}

export function getRegisteredTools(${phase >= 4 ? 'env: { TAVILY_API_KEY?: string }' : ''}): OpenRouterTool[] {
  const tools: OpenRouterTool[] = [
${toolSchemas.join(',\n')}
  ];
${tavilyCondition}
  return tools;
}

export async function executeTool(
  name: string,
  rawArgs: string,
  ctx: ToolContext
): Promise<string> {
  let args: Record<string, unknown> = {};
  try {
    args = rawArgs ? (JSON.parse(rawArgs) as Record<string, unknown>) : {};
  } catch {
    args = {};
  }

  switch (name) {
${caseHandlers.join('\n')}
    default:
      return JSON.stringify({ error: \`Unknown tool: \${name}\` });
  }
}
`;
}

function buildOpenRouterTs(phase: PhaseNumber): string {
  const memoryBlock = phase >= 4
    ? `
  if (memories.length > 0) {
    systemPrompt += '\\n\\nUser Long-Term Memories (with IDs):\\n' +
      memories.map((m) => \`- [#\${m.id}] \${m.content}\`).join('\\n');
  }`
    : '';

  return `import { executeTool, getRegisteredTools } from './tools';
import { ${phase >= 4 ? 'MemoryRow, ' : ''}MessageRow, OpenRouterContentPart, OpenRouterMessage, ToolContext } from './types';

interface OpenRouterResponse {
  choices?: Array<{
    message?: {
      role: 'assistant';
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: { name: string; arguments: string };
      }>;
    };
  }>;
  error?: { message?: string };
}

export async function runAgentCompletion(params: {
  apiKey: string;
  model: string;
  history: MessageRow[];
  userContent: string | OpenRouterContentPart[];${phase >= 4 ? '\n  memories: MemoryRow[];' : ''}
  toolCtx: ToolContext;
}): Promise<string> {
  const { apiKey, model, history, userContent, ${phase >= 4 ? 'memories, ' : ''}toolCtx } = params;

  let systemPrompt =
    'You are a helpful, concise, friendly AI assistant inside Telegram. Always reply in natural Persian (Farsi) unless the user explicitly writes in another language. ' +
    'Format replies cleanly using simple Telegram HTML (<b>, <i>, <code>, <pre>) and avoid unsupported markdown.'${
      phase >= 2
        ? " +\n    ' When asked to build an app, game, calculator, or interactive tool, call create_web_app with a complete, mobile-friendly single-file HTML/CSS/JS document.'"
        : ''
    }${
      phase >= 3
        ? " +\n    ' When the user asks to draw or generate an image, translate their prompt into rich descriptive English and call generate_image.'"
        : ''
    }${
      phase >= 4
        ? " +\n    ' Proactively call save_memory when the user shares lasting personal preferences, goals, or facts, and use fetch_webpage when asked to read a link.'"
        : ''
    };
${memoryBlock}

  const messages: OpenRouterMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userContent },
  ];

  const tools = getRegisteredTools(${phase >= 4 ? 'toolCtx.env' : ''});

  for (let step = 0; step < 5; step++) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: \`Bearer \${apiKey}\`,
        'Content-Type': 'application/json',
        'HTTP-Referer': toolCtx.workerOrigin,
        'X-Title': 'Cloudflare Telegram Agent',
      },
      body: JSON.stringify({
        model,
        messages,
        tools,
        tool_choice: 'auto',
      }),
    });

    const data = (await res.json()) as OpenRouterResponse;
    if (!res.ok || data.error) {
      throw new Error(data.error?.message || \`OpenRouter HTTP \${res.status}\`);
    }

    const assistantMsg = data.choices?.[0]?.message;
    if (!assistantMsg) throw new Error('Empty response from OpenRouter');

    if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
      messages.push({
        role: 'assistant',
        content: assistantMsg.content ?? null,
        tool_calls: assistantMsg.tool_calls,
      });

      for (const call of assistantMsg.tool_calls) {
        const result = await executeTool(call.function.name, call.function.arguments, toolCtx);
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          name: call.function.name,
          content: result,
        });
      }
      continue;
    }

    return assistantMsg.content?.trim() || 'پاسخی دریافت نشد.';
  }

  return 'تعداد مراحل پردازش ابزارها به حداکثر رسید. لطفاً دوباره تلاش کنید.';
}
`;
}

function buildIndexTs(phase: PhaseNumber, config: WorkerConfig): string {
  const imports = [
    `import { decryptSecret, encryptSecret${phase >= 5 ? ', maskApiKey, verifyTelegramInitData' : ''} } from './crypto';`,
    `import {`,
    `  appendMessage,`,
    `  clearMessages,`,
    `  clearUserKey,`,
    `  getAdminStats,`,
    `  getOrCreateUser,`,
    `  getRecentMessages,`,
    `  incrementDailyCount,`,
    `  saveUserEncryptedKey,`,
    `  updateUserModel,`,
    phase >= 2 ? `  deleteWebApp,\n  getWebApp,\n  listUserApps,` : '',
    phase >= 4 ? `  clearAllMemories,\n  deleteMemory,\n  listMemories,` : '',
    phase >= 5 ? `  getDynamicSetting,\n  setDynamicSetting,\n  setUserBanned,` : '',
    `} from './db';`,
    `import { runAgentCompletion } from './openrouter';`,
    `import {`,
    `  answerCallbackQuery,`,
    `  deleteMessage,`,
    `  sendChatAction,`,
    `  sendMessage,`,
    phase >= 3 ? `  getTelegramFileBytes,` : '',
    `} from './telegram';`,
    phase >= 5 ? `import { renderMiniAppHtml } from './panel';` : '',
    `import { Env, OpenRouterContentPart, TelegramInlineButton, TelegramMessage, TelegramUpdate, ToolContext } from './types';`,
  ]
    .filter(Boolean)
    .join('\n');

  return `${imports}

const POPULAR_MODELS = [
  { id: 'openrouter/free', label: 'OpenRouter Free (رایگان)' },
  { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { id: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
  { id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini' },
  { id: 'deepseek/deepseek-chat', label: 'DeepSeek Chat' },
];

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function isAdminUser(chatId: number, env: Env): boolean {
  return Boolean(env.ADMIN_ID && String(chatId) === String(env.ADMIN_ID).trim());
}

async function resolveDefaultModel(env: Env): Promise<string> {
  ${phase >= 5 ? `const dynamic = await getDynamicSetting(env.DB, 'DEFAULT_MODEL');\n  if (dynamic) return dynamic;` : ''}
  return env.DEFAULT_MODEL || '${config.defaultModel || 'openrouter/free'}';
}

async function resolveFreeLimit(env: Env): Promise<number> {
  ${phase >= 5 ? `const dynamic = await getDynamicSetting(env.DB, 'FREE_DAILY_LIMIT');\n  if (dynamic && Number(dynamic) > 0) return Number(dynamic);` : ''}
  return Number(env.FREE_DAILY_LIMIT || '${config.freeDailyLimit || 15}');
}

async function handleCommand(
  command: string,
  argText: string,
  msg: TelegramMessage,
  env: Env,
  workerOrigin: string
): Promise<void> {
  const chatId = msg.chat.id;
  const user = await getOrCreateUser(env.DB, chatId);
  const admin = isAdminUser(chatId, env);
  const byok = Boolean(user.encrypted_key);
  const defaultModel = await resolveDefaultModel(env);
  const freeLimit = await resolveFreeLimit(env);

  switch (command) {
    case '/start': {
      const buttons: TelegramInlineButton[][] = [];
      ${phase >= 5 ? `buttons.push([{ text: '🎛 باز کردن پنل کاربری', web_app: { url: \`\${workerOrigin}/panel\` } }]);` : ''}
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          'سلام! به ربات دستیار هوشمند خوش آمدید.',
          '',
          \`• سهمیه رایگان روزانه: <b>\${freeLimit} پیام در روز</b> (بازنشانی خودکار هر نیمه‌شب UTC)\`,
          '• دسترسی نامحدود (BYOK): می‌توانید کلید اختصاصی OpenRouter خود را با دستور <code>/setkey</code> ثبت کنید تا محدودیت برداشته شود و به همه مدل‌ها دسترسی داشته باشید.',
          '',
          'برای مشاهده راهنما دستور <code>/help</code> را بفرستید.',
        ].join('\\n'),
        { parseMode: 'HTML', inlineKeyboard: buttons }
      );
      return;
    }

    case '/help': {
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          '<b>راهنمای دستورات ربات:</b>',
          '/status - وضعیت اشتراک و سهمیه امروز',
          '/model - انتخاب مدل (ویژه BYOK و ادمین)',
          '/setkey &lt;key&gt; - ثبت کلید اختصاصی OpenRouter',
          '/delkey - حذف کلید و بازگشت به حالت رایگان',
          '/clear - پاک کردن تاریخچه گفتگو',
          ${phase >= 2 ? `'/myapps - لیست وب‌اپ‌ها و بازی‌های ساخته‌شده',` : ''}
          ${phase >= 4 ? `'/memories - مشاهده حافظه بلندمدت ربات',\n          '/forgetall - پاک کردن تمام حافظه بلندمدت',` : ''}
          ${phase >= 5 ? `'/panel - باز کردن مینی‌اپ تنظیمات',` : ''}
          '',
          '<b>چطور کلید رایگان یا اختصاصی OpenRouter بگیریم؟</b>',
          '۱. وارد سایت openrouter.ai شوید و ثبت‌نام کنید.',
          '۲. از بخش Keys یک API Key بسازید (با <code>sk-or-</code> شروع می‌شود).',
          '۳. دستور <code>/setkey کلید_شما</code> را بفرستید؛ پیام شما بلافاصله برای امنیت حذف می‌شود.',
        ].join('\\n'),
        { parseMode: 'HTML' }
      );
      return;
    }

    case '/status': {
      const modeLabel = admin ? 'ادمین (نامحدود)' : byok ? 'BYOK اختصاصی (نامحدود)' : 'رایگان';
      const remaining = admin || byok ? 'نامحدود' : \`\${Math.max(0, freeLimit - user.daily_count)} از \${freeLimit}\`;
      const activeModel = (byok || admin) && user.model ? user.model : defaultModel;
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          '<b>وضعیت حساب شما:</b>',
          \`• حالت اشتراک: <b>\${modeLabel}</b>\`,
          \`• پیام‌های باقی‌مانده امروز: <b>\${remaining}</b>\`,
          \`• مدل فعال: <code>\${escapeHtml(activeModel)}</code>\`,
        ].join('\\n'),
        { parseMode: 'HTML' }
      );
      return;
    }

    case '/model': {
      if (!byok && !admin) {
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          \`در حالت رایگان فقط مدل پیش‌فرض <code>\${escapeHtml(defaultModel)}</code> فعال است.\\nبرای انتخاب مدل دلخواه، کلید OpenRouter خود را با دستور <code>/setkey</code> ثبت کنید.\`,
          { parseMode: 'HTML' }
        );
        return;
      }

      if (argText) {
        await updateUserModel(env.DB, chatId, argText.trim());
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          \`مدل فعال شما به <code>\${escapeHtml(argText.trim())}</code> تغییر یافت.\`,
          { parseMode: 'HTML' }
        );
        return;
      }

      const keyboard: TelegramInlineButton[][] = POPULAR_MODELS.map((m) => [
        { text: m.label, callback_data: \`model:\${m.id}\` },
      ]);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'یک مدل را انتخاب کنید یا نام مدل دلخواه را به صورت <code>/model provider/model-id</code> ارسال نمایید:',
        { parseMode: 'HTML', inlineKeyboard: keyboard }
      );
      return;
    }

    case '/setkey': {
      await deleteMessage(env.BOT_TOKEN, chatId, msg.message_id);
      const key = argText.trim();
      if (!key.startsWith('sk-or-') || key.length < 20) {
        await sendMessage(
          env.BOT_TOKEN,
          chatId,
          'فرمت کلید معتبر نیست. کلید OpenRouter باید با <code>sk-or-</code> شروع شود. پیام قبلی شما برای امنیت حذف شد.',
          { parseMode: 'HTML' }
        );
        return;
      }
      const encrypted = await encryptSecret(key, env.ENCRYPTION_SECRET);
      await saveUserEncryptedKey(env.DB, chatId, encrypted);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'کلید شما با رمزنگاری AES-GCM ذخیره شد و پیام قبلی برای امنیت از چت پاک گردید. اکنون دسترسی نامحدود و انتخاب مدل با <code>/model</code> برای شما فعال است.',
        { parseMode: 'HTML' }
      );
      return;
    }

    case '/delkey': {
      await clearUserKey(env.DB, chatId);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'کلید اختصاصی شما حذف شد و حساب شما به حالت رایگان بازگشت.'
      );
      return;
    }

    case '/clear': {
      await clearMessages(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, 'تاریخچه گفتگوی اخیر پاک شد.');
      return;
    }

    case '/stats': {
      if (!admin) {
        await sendMessage(env.BOT_TOKEN, chatId, 'این دستور فقط برای ادمین ربات در دسترس است.');
        return;
      }
      const stats = await getAdminStats(env.DB);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        [
          '<b>آمار ربات:</b>',
          \`• کل کاربران: <b>\${stats.totalUsers}</b>\`,
          \`• کاربران فعال امروز: <b>\${stats.activeToday}</b>\`,
          \`• کاربران BYOK: <b>\${stats.byokUsers}</b>\`,
          ${phase >= 2 ? `\`• وب‌اپ‌های ساخته‌شده: <b>\${stats.totalApps}</b>\`,` : ''}
        ].join('\\n'),
        { parseMode: 'HTML' }
      );
      return;
    }
${phase >= 2 ? `
    case '/myapps': {
      const apps = await listUserApps(env.DB, chatId, 10);
      if (apps.length === 0) {
        await sendMessage(env.BOT_TOKEN, chatId, 'شما هنوز وب‌اپی نساخته‌اید. از من بخواهید یک بازی یا ابزار HTML بسازم!');
        return;
      }
      const keyboard: TelegramInlineButton[][] = apps.map((app) => [
        { text: \`🚀 \${app.title}\`, web_app: { url: \`\${workerOrigin}/app/\${app.id}\` } },
        { text: '🗑 حذف', callback_data: \`delapp:\${app.id}\` },
      ]);
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'آخرین وب‌اپ‌ها و بازی‌های ساخته‌شده شما:',
        { inlineKeyboard: keyboard }
      );
      return;
    }
` : ''}${phase >= 4 ? `
    case '/memories': {
      const mems = await listMemories(env.DB, chatId, 20);
      if (mems.length === 0) {
        await sendMessage(env.BOT_TOKEN, chatId, 'حافظه بلندمدت شما خالی است.');
        return;
      }
      const keyboard: TelegramInlineButton[][] = mems.map((m) => [
        { text: \`🗑 \${m.content.slice(0, 32)}\`, callback_data: \`delmem:\${m.id}\` },
      ]);
      const lines = mems.map((m) => \`• [#\${m.id}] \${escapeHtml(m.content)}\`).join('\\n');
      await sendMessage(env.BOT_TOKEN, chatId, \`<b>حافظه‌های ذخیره‌شده:</b>\\n\${lines}\`, {
        parseMode: 'HTML',
        inlineKeyboard: keyboard,
      });
      return;
    }

    case '/forgetall': {
      await clearAllMemories(env.DB, chatId);
      await sendMessage(env.BOT_TOKEN, chatId, 'تمام حافظه بلندمدت شما پاک شد.');
      return;
    }
` : ''}${phase >= 5 ? `
    case '/panel': {
      await sendMessage(
        env.BOT_TOKEN,
        chatId,
        'برای مدیریت اشتراک، انتخاب مدل و مشاهده اپ‌ها دکمه زیر را لمس کنید:',
        {
          inlineKeyboard: [[{ text: '🎛 باز کردن پنل مینی‌اپ', web_app: { url: \`\${workerOrigin}/panel\` } }]],
        }
      );
      return;
    }
` : ''}
    default:
      await sendMessage(env.BOT_TOKEN, chatId, 'دستور ناشناخته است. برای راهنما <code>/help</code> را بفرستید.', {
        parseMode: 'HTML',
      });
  }
}

async function processUpdate(update: TelegramUpdate, env: Env, workerOrigin: string): Promise<void> {
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat.id ?? cq.from.id;
    const data = cq.data || '';

    if (data.startsWith('model:')) {
      const modelId = data.slice('model:'.length);
      await updateUserModel(env.DB, chatId, modelId);
      await answerCallbackQuery(env.BOT_TOKEN, cq.id, 'مدل با موفقیت انتخاب شد');
      await sendMessage(env.BOT_TOKEN, chatId, \`مدل فعال به <code>\${escapeHtml(modelId)}</code> تغییر یافت.\`, {
        parseMode: 'HTML',
      });
      return;
    }
    ${phase >= 2 ? `
    if (data.startsWith('delapp:')) {
      const appId = data.slice('delapp:'.length);
      await deleteWebApp(env.DB, appId, chatId);
      await answerCallbackQuery(env.BOT_TOKEN, cq.id, 'وب‌اپ حذف شد');
      return;
    }` : ''}
    ${phase >= 4 ? `
    if (data.startsWith('delmem:')) {
      const memId = Number(data.slice('delmem:'.length));
      await deleteMemory(env.DB, memId, chatId);
      await answerCallbackQuery(env.BOT_TOKEN, cq.id, 'حافظه حذف شد');
      return;
    }` : ''}
    await answerCallbackQuery(env.BOT_TOKEN, cq.id);
    return;
  }

  const msg = update.message;
  if (!msg) return;
  const chatId = msg.chat.id;
  const user = await getOrCreateUser(env.DB, chatId);

  ${phase >= 5 ? `if (user.is_banned === 1) {\n    await sendMessage(env.BOT_TOKEN, chatId, 'دسترسی شما به این ربات محدود شده است.');\n    return;\n  }` : ''}

  const rawText = (msg.text || msg.caption || '').trim();
  if (rawText.startsWith('/')) {
    const spaceIdx = rawText.indexOf(' ');
    const command = (spaceIdx === -1 ? rawText : rawText.slice(0, spaceIdx)).split('@')[0].toLowerCase();
    const argText = spaceIdx === -1 ? '' : rawText.slice(spaceIdx + 1).trim();
    await handleCommand(command, argText, msg, env, workerOrigin);
    return;
  }

  const admin = isAdminUser(chatId, env);
  const byok = Boolean(user.encrypted_key);
  const freeLimit = await resolveFreeLimit(env);

  if (!admin && !byok && user.daily_count >= freeLimit) {
    await sendMessage(
      env.BOT_TOKEN,
      chatId,
      [
        \`سهمیه رایگان امروز شما (<b>\${freeLimit} پیام</b>) به پایان رسیده است.\`,
        'سهمیه شما فردا به‌صورت خودکار ریست می‌شود.',
        '',
        'برای استفاده نامحدود، می‌توانید کلید رایگان یا اختصاصی خود را از openrouter.ai دریافت کرده و با دستور زیر ثبت کنید:',
        '<code>/setkey sk-or-...</code>',
      ].join('\\n'),
      { parseMode: 'HTML' }
    );
    return;
  }

  await sendChatAction(env.BOT_TOKEN, chatId, 'typing');

  let userContent: string | OpenRouterContentPart[] = rawText;
  let storedUserText = rawText;
${phase >= 3 ? `
  if (msg.voice || msg.audio) {
    const fileId = (msg.voice || msg.audio)!.file_id;
    const { bytes } = await getTelegramFileBytes(env.BOT_TOKEN, fileId, 8 * 1024 * 1024);
    const whisperRes = (await env.AI.run('@cf/openai/whisper', {
      audio: [...bytes],
    })) as { text?: string };
    const transcript = (whisperRes?.text || '').trim();
    if (!transcript) {
      await sendMessage(env.BOT_TOKEN, chatId, 'متأسفانه نتوانستم صدای شما را تشخیص دهم. لطفاً دوباره تلاش کنید.');
      return;
    }
    await sendMessage(env.BOT_TOKEN, chatId, \`🎙 متن شنیده‌شده: <i>\${escapeHtml(transcript)}</i>\`, {
      parseMode: 'HTML',
    });
    userContent = transcript;
    storedUserText = transcript;
  } else if (msg.photo && msg.photo.length > 0) {
    const bestPhoto = [...msg.photo].reverse().find((p) => !p.file_size || p.file_size < 4 * 1024 * 1024) ?? msg.photo[0];
    const { bytes } = await getTelegramFileBytes(env.BOT_TOKEN, bestPhoto.file_id, 4 * 1024 * 1024);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const dataUrl = \`data:image/jpeg;base64,\${btoa(binary)}\`;
    const caption = rawText || 'این تصویر را تحلیل کن و توضیح بده.';
    userContent = [
      { type: 'text', text: caption },
      { type: 'image_url', image_url: { url: dataUrl } },
    ];
    storedUserText = \`[تصویر] \${caption}\`;
  }
` : ''}
  if (!storedUserText) return;

  const apiKey = byok && user.encrypted_key
    ? await decryptSecret(user.encrypted_key, env.ENCRYPTION_SECRET)
    : env.DEFAULT_OPENROUTER_KEY;

  const defaultModel = await resolveDefaultModel(env);
  const model = (byok || admin) && user.model ? user.model : defaultModel;
  const history = await getRecentMessages(env.DB, chatId, 12);
  ${phase >= 4 ? `const memories = await listMemories(env.DB, chatId, 20);` : ''}

  const toolCtx: ToolContext = {
    env,
    chatId,
    workerOrigin,
    isAdmin: admin,
    isByok: byok,${phase >= 2 ? '\n    createdApps: [],' : ''}
  };

  try {
    const reply = await runAgentCompletion({
      apiKey,
      model,
      history,
      userContent,${phase >= 4 ? '\n      memories,' : ''}
      toolCtx,
    });

    await appendMessage(env.DB, chatId, 'user', storedUserText);
    await appendMessage(env.DB, chatId, 'assistant', reply);
    if (!admin && !byok) {
      await incrementDailyCount(env.DB, chatId);
    }

    const buttons: TelegramInlineButton[][] = [];
    ${phase >= 2 ? `for (const app of toolCtx.createdApps) {
      buttons.push([
        { text: \`🚀 اجرای \${app.title}\`, web_app: { url: app.url } },
        { text: '🌐 مرورگر', url: app.url },
      ]);
    }` : ''}

    await sendMessage(env.BOT_TOKEN, chatId, reply, {
      parseMode: 'HTML',
      inlineKeyboard: buttons.length ? buttons : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطای نامشخص';
    await sendMessage(env.BOT_TOKEN, chatId, \`خطا در پردازش درخواست: \${message}\`);
  }
}
${phase >= 5 ? `
let modelsCache: { fetchedAt: number; data: Array<{ id: string; name?: string }> } | null = null;

async function handleApiRequest(request: Request, url: URL, env: Env): Promise<Response> {
  const initData = request.headers.get('X-Telegram-Init-Data') || '';
  const verified = await verifyTelegramInitData(initData, env.BOT_TOKEN);
  if (!verified.valid || !verified.userId) {
    return Response.json({ error: 'احراز هویت تلگرام نامعتبر است' }, { status: 401 });
  }

  const chatId = verified.userId;
  const admin = isAdminUser(chatId, env);
  const user = await getOrCreateUser(env.DB, chatId);

  if (url.pathname === '/api/me' && request.method === 'GET') {
    let keyMasked: string | null = null;
    if (user.encrypted_key) {
      try {
        const plain = await decryptSecret(user.encrypted_key, env.ENCRYPTION_SECRET);
        keyMasked = maskApiKey(plain);
      } catch {
        keyMasked = 'sk-or-***';
      }
    }
    const defaultModel = await resolveDefaultModel(env);
    const freeLimit = await resolveFreeLimit(env);
    return Response.json({
      chat_id: chatId,
      is_admin: admin,
      has_key: Boolean(user.encrypted_key),
      key_masked: keyMasked,
      active_model: (user.encrypted_key || admin) && user.model ? user.model : defaultModel,
      daily_count: user.daily_count,
      daily_limit: freeLimit,
    });
  }

  if (url.pathname === '/api/settings' && request.method === 'POST') {
    const body = (await request.json()) as {
      openrouter_key?: string;
      delete_key?: boolean;
      model?: string;
    };
    if (body.delete_key) {
      await clearUserKey(env.DB, chatId);
      return Response.json({ ok: true });
    }
    if (body.openrouter_key) {
      const key = body.openrouter_key.trim();
      if (!key.startsWith('sk-or-')) {
        return Response.json({ error: 'فرمت کلید معتبر نیست' }, { status: 400 });
      }
      const enc = await encryptSecret(key, env.ENCRYPTION_SECRET);
      await saveUserEncryptedKey(env.DB, chatId, enc);
    }
    if (body.model) {
      if (!user.encrypted_key && !admin) {
        return Response.json({ error: 'تغییر مدل فقط برای کاربران BYOK فعال است' }, { status: 403 });
      }
      await updateUserModel(env.DB, chatId, body.model.trim());
    }
    return Response.json({ ok: true });
  }

  if (url.pathname === '/api/models' && request.method === 'GET') {
    const now = Date.now();
    if (!modelsCache || now - modelsCache.fetchedAt > 5 * 60 * 1000) {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      const json = (await res.json()) as { data?: Array<{ id: string; name?: string }> };
      modelsCache = { fetchedAt: now, data: json.data ?? [] };
    }
    return Response.json({ models: modelsCache.data });
  }

  if (url.pathname === '/api/apps') {
    if (request.method === 'GET') {
      const apps = await listUserApps(env.DB, chatId, 30);
      return Response.json({ apps });
    }
    if (request.method === 'DELETE') {
      const id = url.searchParams.get('id') || '';
      await deleteWebApp(env.DB, id, chatId);
      return Response.json({ ok: true });
    }
  }

  if (url.pathname === '/api/memories') {
    if (request.method === 'GET') {
      const memories = await listMemories(env.DB, chatId, 50);
      return Response.json({ memories });
    }
    if (request.method === 'DELETE') {
      const id = Number(url.searchParams.get('id'));
      await deleteMemory(env.DB, id, chatId);
      return Response.json({ ok: true });
    }
  }

  if (url.pathname.startsWith('/api/admin/')) {
    if (!admin) return Response.json({ error: 'دسترسی غیرمجاز' }, { status: 403 });
    if (url.pathname === '/api/admin/stats' && request.method === 'GET') {
      const stats = await getAdminStats(env.DB);
      return Response.json({
        ...stats,
        freeDailyLimit: await resolveFreeLimit(env),
        defaultModel: await resolveDefaultModel(env),
      });
    }
    if (url.pathname === '/api/admin/settings' && request.method === 'POST') {
      const body = (await request.json()) as { FREE_DAILY_LIMIT?: number; DEFAULT_MODEL?: string };
      if (body.FREE_DAILY_LIMIT && body.FREE_DAILY_LIMIT > 0) {
        await setDynamicSetting(env.DB, 'FREE_DAILY_LIMIT', String(body.FREE_DAILY_LIMIT));
      }
      if (body.DEFAULT_MODEL) {
        await setDynamicSetting(env.DB, 'DEFAULT_MODEL', body.DEFAULT_MODEL.trim());
      }
      return Response.json({ ok: true });
    }
    if (url.pathname === '/api/admin/ban' && request.method === 'POST') {
      const body = (await request.json()) as { chat_id: number; is_banned: boolean };
      await setUserBanned(env.DB, Number(body.chat_id), Boolean(body.is_banned));
      return Response.json({ ok: true });
    }
  }

  return Response.json({ error: 'Not Found' }, { status: 404 });
}
` : ''}
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const workerOrigin = url.origin;
${phase >= 2 ? `
    if (request.method === 'GET' && url.pathname.startsWith('/app/')) {
      const appId = url.pathname.slice('/app/'.length).replace(/[^a-zA-Z0-9_-]/g, '');
      const app = appId ? await getWebApp(env.DB, appId) : null;
      if (!app) {
        return new Response(
          '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>یافت نشد</title></head><body style="font-family:Tahoma,sans-serif;text-align:center;padding:48px;"><h2>وب‌اپ مورد نظر یافت نشد</h2><p>این لینک معتبر نیست یا حذف شده است.</p></body></html>',
          { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
      return new Response(app.html, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
` : ''}${phase >= 5 ? `
    if (request.method === 'GET' && url.pathname === '/panel') {
      return new Response(renderMiniAppHtml(), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, url, env);
    }
` : ''}
    if (request.method === 'POST') {
      const secretHeader = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
      if (env.BOT_SECRET && secretHeader !== env.BOT_SECRET) {
        return new Response('Unauthorized', { status: 401 });
      }
      const update = (await request.json()) as TelegramUpdate;
      ctx.waitUntil(processUpdate(update, env, workerOrigin));
      return new Response('OK', { status: 200 });
    }

    return new Response('Telegram Agent Worker is running.', { status: 200 });
  },
};
`;
}

export function generateWorkerFiles(phase: PhaseNumber, config: WorkerConfig): GeneratedFile[] {
  const files: GeneratedFile[] = [
    {
      path: 'wrangler.jsonc',
      language: 'json',
      minPhase: 1,
      updatedInPhases: [1, 3],
      summaryFa: 'پیکربندی ورکر کلادفلر، اتصال دیتابیس D1 و بایندینگ Workers AI',
      summaryEn: 'Cloudflare Worker configuration, D1 database binding, and Workers AI binding',
      content: buildWranglerJsonc(phase, config),
    },
    {
      path: 'schema.sql',
      language: 'sql',
      minPhase: 1,
      updatedInPhases: [1, 2, 3, 4, 5],
      summaryFa: 'ساختار کامل جداول دیتابیس D1 متناسب با فاز انتخاب‌شده',
      summaryEn: 'Complete D1 SQLite schema for the selected phase',
      content: buildSchemaSql(phase),
    },
  ];

  if (phase >= 2) {
    files.push({
      path: 'migrations.sql',
      language: 'sql',
      minPhase: 2,
      updatedInPhases: [2, 3, 4, 5],
      summaryFa: 'دستورات مهاجرت SQL برای ارتقای دیتابیس از فاز قبلی',
      summaryEn: 'Incremental D1 SQL migrations for upgrading existing deployments',
      content: buildMigrationsSql(phase),
    });
  }

  files.push(
    {
      path: 'src/types.ts',
      language: 'typescript',
      minPhase: 1,
      updatedInPhases: [1, 2, 3, 4, 5],
      summaryFa: 'تعریف تایپ‌های محیطی Env، جداول دیتابیس و ساختار پیام‌های تلگرام',
      summaryEn: 'TypeScript interfaces for Worker Env, D1 rows, Telegram updates, and OpenRouter',
      content: buildTypesTs(phase),
    },
    {
      path: 'src/crypto.ts',
      language: 'typescript',
      minPhase: 1,
      updatedInPhases: [1, 5],
      summaryFa: 'رمزنگاری AES-GCM کلید کاربران و تایید امضای HMAC-SHA256 مینی‌اپ',
      summaryEn: 'Web Crypto AES-GCM key encryption and Telegram Mini App HMAC verification',
      content: buildCryptoTs(phase),
    },
    {
      path: 'src/db.ts',
      language: 'typescript',
      minPhase: 1,
      updatedInPhases: [1, 2, 3, 4, 5],
      summaryFa: 'توابع کوئری دیتابیس D1 برای کاربران، پیام‌ها، وب‌اپ‌ها، حافظه و تنظیمات',
      summaryEn: 'Encapsulated D1 queries for users, messages, apps, memories, and settings',
      content: buildDbTs(phase),
    },
    {
      path: 'src/telegram.ts',
      language: 'typescript',
      minPhase: 1,
      updatedInPhases: [1, 3],
      summaryFa: 'ابزارهای API تلگرام، تقسیم پیام‌های طولانی، دانلود فایل و ارسال تصویر',
      summaryEn: 'Telegram Bot API helpers, safe message splitting, file fetch, and photo upload',
      content: buildTelegramTs(phase),
    },
    {
      path: 'src/tools/index.ts',
      language: 'typescript',
      minPhase: 1,
      updatedInPhases: [1, 2, 3, 4],
      summaryFa: 'رجیستری ماژولار ابزارهای ایجنت (زمان، ساخت وب‌اپ، Flux، حافظه، وب‌خوان)',
      summaryEn: 'Modular agent tool registry (time, web app builder, Flux image, memory, web reader)',
      content: buildToolsIndexTs(phase, config),
    },
    {
      path: 'src/openrouter.ts',
      language: 'typescript',
      minPhase: 1,
      updatedInPhases: [1, 2, 3, 4],
      summaryFa: 'اتصال به OpenRouter و حلقه اجرای چندمرحله‌ای Tool Calling',
      summaryEn: 'OpenRouter chat completions client and multi-turn tool-calling loop',
      content: buildOpenRouterTs(phase),
    }
  );

  if (phase >= 5) {
    files.push({
      path: 'src/panel.ts',
      language: 'typescript',
      minPhase: 5,
      updatedInPhases: [5],
      summaryFa: 'رابط کاربری تک‌فایل RTL فارسی مینی‌اپ تلگرام (کاربر + پنل مدیریت)',
      summaryEn: 'Self-contained RTL Persian Telegram Mini App HTML/CSS/JS (User + Admin)',
      content: generatePanelTs(),
    });
  }

  files.push({
    path: 'src/index.ts',
    language: 'typescript',
    minPhase: 1,
    updatedInPhases: [1, 2, 3, 4, 5],
    summaryFa: 'نقطه ورود اصلی ورکر، وب‌هوک امن، دستورات فارسی، روت /app و /panel',
    summaryEn: 'Main Worker entrypoint handling webhooks, Persian commands, /app, and /panel',
    content: buildIndexTs(phase, config),
  });

  return files;
}
