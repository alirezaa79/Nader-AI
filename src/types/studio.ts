export type PhaseNumber = 1 | 2 | 3 | 4 | 5;
export type StudioView = 'builder' | 'simulator' | 'miniapp' | 'deploy';
export type Language = 'fa' | 'en';
export type ThemeMode = 'light' | 'dark';
export type SimRole = 'free' | 'byok' | 'admin';

export interface WorkerConfig {
  workerName: string;
  workerUrl: string;
  defaultModel: string;
  freeDailyLimit: number;
  freeImageLimit: number;
  adminId: string;
  enableTavily: boolean;
}

export interface GeneratedFile {
  path: string;
  language: 'json' | 'sql' | 'typescript' | 'markdown';
  minPhase: PhaseNumber;
  updatedInPhases: PhaseNumber[];
  summaryFa: string;
  summaryEn: string;
  content: string;
}

export interface SimUser {
  chat_id: number;
  username: string;
  first_name: string;
  tier: 'free' | 'byok';
  key_masked: string | null;
  model: string | null;
  daily_count: number;
  daily_date: string;
  image_count: number;
  image_date: string;
  is_banned: boolean;
}

export interface SimMessage {
  id: string;
  chat_id: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  deleted?: boolean;
  mediaType?: 'photo' | 'voice' | 'generated_image';
  mediaPreview?: string;
  inlineButtons?: Array<Array<{
    text: string;
    callbackData?: string;
    webAppId?: string;
    url?: string;
  }>>;
  toolCalls?: Array<{
    name: string;
    args: Record<string, unknown>;
    resultSummary: string;
  }>;
}

export interface SimApp {
  id: string;
  chat_id: number;
  title: string;
  html: string;
  created_at: string;
}

export interface SimMemory {
  id: number;
  chat_id: number;
  content: string;
  created_at: string;
}

export interface SimSettings {
  FREE_DAILY_LIMIT: number;
  DEFAULT_MODEL: string;
}

export interface SimulatedD1Store {
  users: SimUser[];
  messages: SimMessage[];
  apps: SimApp[];
  memories: SimMemory[];
  settings: SimSettings;
}
