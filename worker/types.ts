export interface D1ResultMeta {
  changes?: number;
  last_row_id?: number;
}

export interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  meta?: D1ResultMeta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<D1Result<T>>;
  all<T = unknown>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface WorkerAi {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface Env {
  DB: D1Database;
  AI: WorkerAi;
  ADMIN_PASSWORD?: string;
  BOT_TOKEN: string;
  BOT_SECRET: string;
  DEFAULT_OPENROUTER_KEY: string;
  ENCRYPTION_SECRET: string;
  ADMIN_ID: string;
  TAVILY_API_KEY?: string;
  DEFAULT_MODEL: string;
  FREE_DAILY_LIMIT: string;
  FREE_IMAGE_LIMIT?: string;
  CUSTOM_API_BASE_URL?: string;
  CUSTOM_API_KEY?: string;
  ACTIVE_PROVIDER_MODE?: string;
}

export interface UserRow {
  chat_id: number;
  encrypted_key: string | null;
  model: string | null;
  daily_count: number;
  daily_date: string;
  image_count: number;
  image_date: string;
  is_banned: number;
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

export interface AppRow {
  id: string;
  chat_id: number;
  title: string;
  html: string;
  created_at: string;
}

export interface MemoryRow {
  id: number;
  chat_id: number;
  content: string;
  created_at: string;
}

export interface SettingRow {
  key: string;
  value: string;
  updated_at: string;
}

export interface ProviderKeyRow {
  id: string;
  provider: string;
  label: string;
  base_url: string;
  model: string;
  encrypted_key: string;
  priority: number;
  is_enabled: number;
  cooldown_until: number;
  fail_count: number;
  success_count: number;
  last_error: string;
  created_at: string;
}

export interface TelegramInlineButton {
  text: string;
  callback_data?: string;
  url?: string;
  web_app?: { url: string };
}

export interface TelegramMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: { id: number; first_name?: string; username?: string };
  text?: string;
  caption?: string;
  photo?: Array<{ file_id: string; width: number; height: number; file_size?: number }>;
  voice?: { file_id: string; duration: number; mime_type?: string; file_size?: number };
  audio?: { file_id: string; duration: number; mime_type?: string; file_size?: number };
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
  isByok: boolean;
  createdApps: Array<{ id: string; title: string; url: string }>;
}
