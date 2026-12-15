import { executeTool, getRegisteredTools } from './tools';
import { MemoryRow, MessageRow, OpenRouterContentPart, OpenRouterMessage, ToolContext } from './types';

export type ProviderKind = 'openrouter' | 'gemini' | 'groq' | 'openai' | 'custom' | 'workers-ai';

export interface ProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  keyHint: string;
  isCustom?: boolean;
  models: Array<{ id: string; label: string }>;
}

export const BUILT_IN_PROVIDERS: ProviderPreset[] = [
  {
    id: 'google',
    label: 'Google Gemini (گوگل جمینای)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyHint: 'AIzaSy...',
    models: [
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Flash / Hydrogen (جدیدترین و سریع)' },
      { id: 'gemini-4-neon', label: 'Gemini 4 Pro / Neon (قدرتمند)' },
      { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (استدلال عمیق)' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (سبک و پرظرفیت)' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
      { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro Preview' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
    ],
  },
  {
    id: 'groq',
    label: 'Groq (گراک - بسیار سریع)',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyHint: 'gsk_...',
    models: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
      { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout 17B' },
      { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
    ],
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (اوپن‌روتر)',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyHint: 'sk-or-v1-...',
    models: [
      { id: 'openrouter/free', label: 'OpenRouter Free (خودکار رایگان)' },
      { id: 'google/gemini-2.5-flash', label: 'Google Gemini 2.5 Flash' },
      { id: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
      { id: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o Mini' },
      { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (Free)' },
    ],
  },
  {
    id: 'openai',
    label: 'OpenAI (چت‌جی‌پی‌تی)',
    baseUrl: 'https://api.openai.com/v1',
    keyHint: 'sk-...',
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
      { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
      { id: 'gpt-4o', label: 'GPT-4o' },
      { id: 'o4-mini', label: 'o4-mini' },
    ],
  },
  {
    id: 'deepseek',
    label: 'DeepSeek (دیپ‌سیک)',
    baseUrl: 'https://api.deepseek.com/v1',
    keyHint: 'sk-...',
    models: [
      { id: 'deepseek-chat', label: 'DeepSeek V3 (Chat)' },
      { id: 'deepseek-reasoner', label: 'DeepSeek R1 (Reasoner)' },
    ],
  },
  {
    id: 'cerebras',
    label: 'Cerebras (سربراس - فوق‌سریع)',
    baseUrl: 'https://api.cerebras.ai/v1',
    keyHint: 'csk-...',
    models: [
      { id: 'llama-3.3-70b', label: 'Llama 3.3 70B' },
      { id: 'qwen-3-32b', label: 'Qwen 3 32B' },
      { id: 'llama3.1-8b', label: 'Llama 3.1 8B' },
    ],
  },
  {
    id: 'mistral',
    label: 'Mistral AI (میسترال)',
    baseUrl: 'https://api.mistral.ai/v1',
    keyHint: 'کلید API میسترال',
    models: [
      { id: 'mistral-small-latest', label: 'Mistral Small Latest' },
      { id: 'mistral-large-latest', label: 'Mistral Large Latest' },
      { id: 'codestral-latest', label: 'Codestral Latest' },
    ],
  },
  {
    id: 'together',
    label: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    keyHint: 'کلید API توگدر',
    models: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', label: 'Llama 3.3 70B Turbo' },
      { id: 'deepseek-ai/DeepSeek-V3', label: 'DeepSeek V3' },
      { id: 'Qwen/Qwen2.5-72B-Instruct-Turbo', label: 'Qwen 2.5 72B Turbo' },
    ],
  },
  {
    id: 'avalai',
    label: 'AvalAI (آوال‌ای‌آی)',
    baseUrl: 'https://api.avalai.ir/v1',
    keyHint: 'aa-...',
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { id: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
      { id: 'deepseek-chat', label: 'DeepSeek Chat' },
    ],
  },
  {
    id: 'custom',
    label: 'سایر سایت‌ها / سرویس‌دهنده دلخواه (لینک HTTPS)',
    baseUrl: '',
    keyHint: 'API Key سایت دلخواه',
    isCustom: true,
    models: [],
  },
];

export function getProviderPreset(id: string): ProviderPreset | undefined {
  return BUILT_IN_PROVIDERS.find((p) => p.id === id);
}

export class ProviderRequestError extends Error {
  status: number;
  retryAfterSec?: number;

  constructor(message: string, status = 500, retryAfterSec?: number) {
    super(message);
    this.name = 'ProviderRequestError';
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

const PRIVATE_OR_LOCAL_HOST_RE =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|0\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+|100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\.\d+\.\d+)$/i;

export function validateAndNormalizeBaseUrl(
  rawUrl: string
): { ok: true; baseUrl: string; chatEndpoint: string } | { ok: false; error: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'لطفاً آدرس Base URL سرویس‌دهنده را وارد کنید.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'فرمت آدرس URL معتبر نیست (مثال: https://api.avalai.ir/v1).' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'برای امنیت، فقط آدرس‌های HTTPS پشتیبانی می‌شوند.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'آدرس URL نباید شامل نام کاربری یا رمز عبور باشد.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    !host.includes('.') ||
    host.startsWith('[') ||
    host.endsWith('.local') ||
    host.endsWith('.localhost') ||
    host.endsWith('.internal') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    PRIVATE_OR_LOCAL_HOST_RE.test(host)
  ) {
    return { ok: false, error: 'دامنه واردشده معتبر یا عمومی نیست.' };
  }

  let cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (cleanPath.endsWith('/chat/completions')) {
    cleanPath = cleanPath.slice(0, -'/chat/completions'.length);
  } else if (cleanPath.endsWith('/models')) {
    cleanPath = cleanPath.slice(0, -'/models'.length);
  }

  const baseUrl = `${parsed.origin}${cleanPath}`;
  return {
    ok: true,
    baseUrl,
    chatEndpoint: `${baseUrl}/chat/completions`,
  };
}

export async function fetchCustomProviderModels(
  rawBaseUrl: string,
  apiKey: string
): Promise<{ models: Array<{ id: string; label: string }>; resolvedBaseUrl: string }> {
  const checked = validateAndNormalizeBaseUrl(rawBaseUrl);
  if (!checked.ok) {
    throw new Error(checked.error);
  }

  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('لطفاً API Key سرویس‌دهنده را وارد کنید.');
  }

  const tryUrls = [checked.baseUrl];
  if (!checked.baseUrl.endsWith('/v1') && !checked.baseUrl.endsWith('/openai')) {
    tryUrls.push(`${checked.baseUrl}/v1`);
  }

  let lastError = 'دریافت لیست مدل‌ها ناموفق بود.';
  for (const candidateBase of tryUrls) {
    const modelsUrl = `${candidateBase}/models`;
    const res = await fetch(modelsUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanKey}`,
        Accept: 'application/json',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });

    if (res.status >= 300 && res.status < 400) {
      lastError = `تغییر مسیر (Redirect ${res.status}) از طرف سرویس‌دهنده مجاز نیست.`;
      continue;
    }

    const rawText = await res.text();
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      lastError = `پاسخ غیرمعتبر از ${modelsUrl} (کد ${res.status})`;
      continue;
    }

    if (!res.ok) {
      const errObj = parsed as { error?: { message?: string }; message?: string } | null;
      lastError = errObj?.error?.message || errObj?.message || `خطای سرور سرویس‌دهنده (کد ${res.status})`;
      if (res.status === 404) continue;
      throw new Error(lastError);
    }

    const obj = parsed as { data?: unknown; models?: unknown } | unknown[];
    const list = Array.isArray(obj)
      ? obj
      : Array.isArray(obj?.data)
        ? obj.data
        : Array.isArray(obj?.models)
          ? obj.models
          : [];

    const seen = new Set<string>();
    const models: Array<{ id: string; label: string }> = [];
    for (const item of list) {
      if (typeof item === 'string' && item.trim()) {
        const id = item.trim().replace(/^models\//, '');
        if (!seen.has(id)) {
          seen.add(id);
          models.push({ id, label: id });
        }
      } else if (item && typeof item === 'object') {
        const rec = item as { id?: unknown; name?: unknown; owned_by?: unknown };
        const rawId =
          typeof rec.id === 'string' ? rec.id.trim() : typeof rec.name === 'string' ? rec.name.trim() : '';
        const id = rawId.replace(/^models\//, '');
        if (id && !seen.has(id)) {
          seen.add(id);
          const cleanName = typeof rec.name === 'string' ? rec.name.trim().replace(/^models\//, '') : '';
          const displayName = cleanName && cleanName !== id ? `${cleanName} (${id})` : id;
          models.push({ id, label: displayName });
        }
      }
    }

    models.sort((a, b) => a.id.localeCompare(b.id));
    if (models.length === 0) {
      lastError = 'این آدرس لیستی از مدل‌ها برنگرداند.';
      continue;
    }

    return { models, resolvedBaseUrl: candidateBase };
  }

  throw new Error(lastError);
}

export function detectProviderFromKey(apiKey: string): {
  provider: ProviderKind;
  labelFa: string;
  endpoint: string;
  defaultModel: string;
} {
  const key = apiKey.trim();
  if (key.startsWith('sk-or-')) {
    return {
      provider: 'openrouter',
      labelFa: 'OpenRouter',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      defaultModel: 'openrouter/free',
    };
  }
  if (key.startsWith('AIza')) {
    return {
      provider: 'gemini',
      labelFa: 'Google Gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      defaultModel: 'gemini-4-hydrogen',
    };
  }
  if (key.startsWith('gsk_')) {
    return {
      provider: 'groq',
      labelFa: 'Groq',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      defaultModel: 'llama-3.3-70b-versatile',
    };
  }
  if (key.startsWith('sk-')) {
    return {
      provider: 'openai',
      labelFa: 'OpenAI',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      defaultModel: 'gpt-4o-mini',
    };
  }
  return {
    provider: 'workers-ai',
    labelFa: 'Cloudflare Workers AI',
    endpoint: '',
    defaultModel: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  };
}

export function isValidByokKeyFormat(key: string): boolean {
  const k = key.trim();
  if (k.length < 20) return false;
  return (
    k.startsWith('sk-or-') ||
    k.startsWith('AIza') ||
    k.startsWith('gsk_') ||
    k.startsWith('sk-')
  );
}

interface OpenAICompatResponse {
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

function flattenContentToText(content: string | OpenRouterContentPart[] | null): string {
  if (!content) return '';
  if (typeof content === 'string') return content;
  return content
    .map((p) => (p.type === 'text' ? p.text : '[تصویر پیوست‌شده]'))
    .join('\n');
}

async function runWorkersAiFallback(params: {
  model: string;
  systemPrompt: string;
  history: MessageRow[];
  userContent: string | OpenRouterContentPart[];
  toolCtx: ToolContext;
}): Promise<string> {
  const cfModel = params.model.startsWith('@cf/')
    ? params.model
    : '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: params.systemPrompt },
    ...params.history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: flattenContentToText(params.userContent) },
  ];

  const tools = getRegisteredTools(params.toolCtx.env).map((t) => ({
    name: t.function.name,
    description: t.function.description,
    parameters: t.function.parameters,
  }));

  try {
    const res = (await params.toolCtx.env.AI.run(cfModel, {
      messages,
      tools,
    })) as {
      response?: string;
      tool_calls?: Array<{ name: string; arguments: Record<string, unknown> | string }>;
    };

    if (res?.tool_calls && res.tool_calls.length > 0) {
      const toolOutputs: string[] = [];
      for (const call of res.tool_calls) {
        const rawArgs =
          typeof call.arguments === 'string' ? call.arguments : JSON.stringify(call.arguments ?? {});
        const out = await executeTool(call.name, rawArgs, params.toolCtx);
        toolOutputs.push(`${call.name}: ${out}`);
      }
      const followUp = (await params.toolCtx.env.AI.run(cfModel, {
        messages: [
          ...messages,
          { role: 'assistant', content: `Tool results:\n${toolOutputs.join('\n')}` },
          { role: 'user', content: 'بر اساس نتیجه ابزارها، پاسخ نهایی را به فارسی بنویس.' },
        ],
      })) as { response?: string };
      return followUp?.response?.trim() || 'پاسخ آماده شد.';
    }

    if (res?.response) return res.response.trim();
  } catch {
    // Fallback without tool schema if the selected @cf model does not support function calling
  }

  const plainRes = (await params.toolCtx.env.AI.run(cfModel, {
    messages,
  })) as { response?: string };
  return plainRes?.response?.trim() || 'پاسخی از هوش مصنوعی رایگان کلادفلر دریافت نشد.';
}

export async function runAgentCompletion(params: {
  apiKey?: string;
  customBaseUrl?: string;
  model: string;
  history: MessageRow[];
  userContent: string | OpenRouterContentPart[];
  memories: MemoryRow[];
  toolCtx: ToolContext;
  throwOnFailure?: boolean;
}): Promise<string> {
  const { apiKey, customBaseUrl, model, history, userContent, memories, toolCtx, throwOnFailure } = params;

  let systemPrompt =
    'You are a helpful, concise, friendly AI assistant inside Telegram. Always reply in natural Persian (Farsi) unless the user explicitly writes in another language. ' +
    'Format replies cleanly using simple Telegram HTML (<b>, <i>, <code>, <pre>) and avoid unsupported markdown. ' +
    'When asked to build an app, game, calculator, or interactive tool, call create_web_app with a complete, mobile-friendly single-file HTML/CSS/JS document. ' +
    'When the user asks to draw or generate an image, translate their prompt into rich descriptive English and call generate_image. ' +
    'Proactively call save_memory when the user shares lasting personal preferences, goals, or facts, and use fetch_webpage when asked to read a link.';

  if (memories.length > 0) {
    systemPrompt +=
      '\n\nUser Long-Term Memories (with IDs):\n' +
      memories.map((m) => `- [#${m.id}] ${m.content}`).join('\n');
  }

  const cleanKey = (apiKey || '').trim();
  const cleanCustomBase = (customBaseUrl || '').trim();

  if (!cleanKey || (!cleanCustomBase && model.startsWith('@cf/'))) {
    return runWorkersAiFallback({
      model,
      systemPrompt,
      history,
      userContent,
      toolCtx,
    });
  }

  let providerInfo: {
    provider: ProviderKind;
    labelFa: string;
    endpoint: string;
    defaultModel: string;
  };

  if (cleanCustomBase) {
    const validated = validateAndNormalizeBaseUrl(cleanCustomBase);
    if (!validated.ok) {
      throw new Error(validated.error);
    }
    providerInfo = {
      provider: 'custom',
      labelFa: 'سرویس‌دهنده سوم‌شخص',
      endpoint: validated.chatEndpoint,
      defaultModel: model || 'gpt-4o-mini',
    };
  } else {
    providerInfo = detectProviderFromKey(cleanKey);
    if (providerInfo.provider === 'workers-ai') {
      return runWorkersAiFallback({
        model,
        systemPrompt,
        history,
        userContent,
        toolCtx,
      });
    }
  }

  const effectiveModel =
    providerInfo.provider === 'custom'
      ? model || providerInfo.defaultModel
      : !model || model === 'openrouter/free'
        ? providerInfo.defaultModel
        : model;

  const messages: OpenRouterMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userContent },
  ];

  const tools = getRegisteredTools(toolCtx.env);
  let includeTools = true;

  try {
    for (let step = 0; step < 5; step++) {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${cleanKey}`,
        'Content-Type': 'application/json',
      };
      if (providerInfo.provider === 'openrouter') {
        headers['HTTP-Referer'] = toolCtx.workerOrigin;
        headers['X-Title'] = 'Cloudflare Telegram Agent';
      }

      const reqBody: Record<string, unknown> = {
        model: effectiveModel,
        messages,
      };
      if (includeTools && tools.length > 0) {
        reqBody.tools = tools;
        reqBody.tool_choice = 'auto';
      }

      const res = await fetch(providerInfo.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(reqBody),
        ...(providerInfo.provider === 'custom' ? { redirect: 'manual' as RequestRedirect } : {}),
      });

      if (providerInfo.provider === 'custom' && res.status >= 300 && res.status < 400) {
        throw new ProviderRequestError(
          `تغییر مسیر (Redirect ${res.status}) از طرف سرویس‌دهنده مجاز نیست.`,
          res.status
        );
      }

      const rawText = await res.text();
      let data: OpenAICompatResponse;
      try {
        data = JSON.parse(rawText) as OpenAICompatResponse;
      } catch {
        throw new ProviderRequestError(
          `${providerInfo.labelFa} پاسخ غیرمعتبر (HTTP ${res.status}) برگرداند.`,
          res.status
        );
      }

      if (!res.ok || data.error) {
        // Many third-party OpenAI-compatible endpoints or models do not support tool calling; retry once without tools
        if (includeTools && (res.status === 400 || res.status === 422) && providerInfo.provider === 'custom') {
          includeTools = false;
          step--;
          continue;
        }
        const retryHeader = res.headers.get('Retry-After');
        const parsedRetry = retryHeader ? Number(retryHeader) : NaN;
        const retryAfterSec =
          Number.isFinite(parsedRetry) && parsedRetry > 0
            ? Math.min(Math.max(Math.round(parsedRetry), 30), 3600)
            : undefined;
        throw new ProviderRequestError(
          data.error?.message || `${providerInfo.labelFa} HTTP ${res.status}`,
          res.status,
          retryAfterSec
        );
      }

      const assistantMsg = data.choices?.[0]?.message;
      if (!assistantMsg) throw new ProviderRequestError(`Empty response from ${providerInfo.labelFa}`, 502);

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
  } catch (err) {
    if (throwOnFailure) {
      throw err;
    }
    // Show real error to admin/BYOK or when custom provider fails for admin; fall back to Workers AI for free non-admin users
    if (!toolCtx.isByok && !toolCtx.isAdmin) {
      return runWorkersAiFallback({
        model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
        systemPrompt,
        history,
        userContent,
        toolCtx,
      });
    }
    throw err;
  }
}

export interface KeyRingCandidate {
  id: string;
  provider: string;
  label: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  cooldownUntil: number;
  failCount: number;
}

function computeCooldownSeconds(err: unknown, prevFailCount: number): number {
  const status = err instanceof ProviderRequestError ? err.status : 500;
  const retryAfter = err instanceof ProviderRequestError ? err.retryAfterSec : undefined;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();

  if (retryAfter) return retryAfter;

  if (
    status === 402 ||
    msg.includes('insufficient') ||
    msg.includes('credit') ||
    msg.includes('billing') ||
    msg.includes('daily limit') ||
    msg.includes('quota exceeded')
  ) {
    return 1800; // 30 minutes
  }

  if (
    status === 429 ||
    status === 529 ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('overloaded')
  ) {
    const multiplier = Math.min(Math.max(prevFailCount + 1, 1), 5);
    return 180 * multiplier; // 3m -> 6m -> 9m -> 12m -> 15m
  }

  if (status === 401 || status === 403 || msg.includes('invalid api key') || msg.includes('unauthorized')) {
    return 900; // 15 minutes
  }

  return 60; // Short 1-minute cooldown on transient 5xx/network errors
}

export async function runKeyRingCompletion(params: {
  candidates: KeyRingCandidate[];
  history: MessageRow[];
  userContent: string | OpenRouterContentPart[];
  memories: MemoryRow[];
  toolCtx: ToolContext;
  onSuccess: (id: string) => Promise<void>;
  onFailure: (id: string, cooldownUntil: number, errorMessage: string) => Promise<void>;
}): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const ready = params.candidates.filter((c) => c.cooldownUntil <= nowSec && Boolean(c.apiKey));
  const cooling = params.candidates
    .filter((c) => c.cooldownUntil > nowSec && Boolean(c.apiKey))
    .sort((a, b) => a.cooldownUntil - b.cooldownUntil);

  // Try all ready keys in priority order first; if all fail, try cooled-down keys as last resort
  const orderedQueue = [...ready, ...cooling];
  let lastError = 'هیچ کلید فعالی در حلقه پاسخ نداد.';

  for (const slot of orderedQueue) {
    try {
      const reply = await runAgentCompletion({
        apiKey: slot.apiKey,
        customBaseUrl: slot.baseUrl,
        model: slot.model,
        history: params.history,
        userContent: params.userContent,
        memories: params.memories,
        toolCtx: params.toolCtx,
        throwOnFailure: true,
      });
      await params.onSuccess(slot.id);
      return reply;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطای نامشخص';
      lastError = `${slot.label || slot.provider} (${slot.model}): ${msg}`;
      const cooldownSec = computeCooldownSeconds(err, slot.failCount);
      const cooldownUntil = Math.floor(Date.now() / 1000) + cooldownSec;
      await params.onFailure(slot.id, cooldownUntil, msg);
    }
  }

  // Ultimate fallback to free Cloudflare Workers AI so the bot stays alive even if every key hits limit
  const fallbackReply = await runAgentCompletion({
    apiKey: '',
    model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    history: params.history,
    userContent: params.userContent,
    memories: params.memories,
    toolCtx: params.toolCtx,
  });

  if (params.toolCtx.isAdmin) {
    const safeErr = lastError
      .slice(0, 120)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `<i>⚠️ تمام کلیدهای حلقه به لیمیت یا خطا خوردند (${safeErr}). پاسخ با هوش مصنوعی رایگان کلادفلر تولید شد:</i>\n\n${fallbackReply}`;
  }
  return fallbackReply;
}
