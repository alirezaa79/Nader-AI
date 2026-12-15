import { executeTool, getRegisteredTools } from './tools';
import { MemoryRow, MessageRow, OpenRouterContentPart, OpenRouterMessage, ToolContext } from './types';

export type ProviderKind = 'openrouter' | 'gemini' | 'groq' | 'openai' | 'custom' | 'workers-ai';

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
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });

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
        const id = item.trim();
        if (!seen.has(id)) {
          seen.add(id);
          models.push({ id, label: id });
        }
      } else if (item && typeof item === 'object') {
        const rec = item as { id?: unknown; name?: unknown; owned_by?: unknown };
        const id = typeof rec.id === 'string' ? rec.id.trim() : typeof rec.name === 'string' ? rec.name.trim() : '';
        if (id && !seen.has(id)) {
          seen.add(id);
          const displayName =
            typeof rec.name === 'string' && rec.name.trim() && rec.name.trim() !== id
              ? `${rec.name.trim()} (${id})`
              : id;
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
      defaultModel: 'gemini-2.5-flash',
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
}): Promise<string> {
  const { apiKey, customBaseUrl, model, history, userContent, memories, toolCtx } = params;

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
        ...(providerInfo.provider === 'custom' ? { redirect: 'error' as RequestRedirect } : {}),
      });

      const rawText = await res.text();
      let data: OpenAICompatResponse;
      try {
        data = JSON.parse(rawText) as OpenAICompatResponse;
      } catch {
        throw new Error(`${providerInfo.labelFa} پاسخ غیرمعتبر (HTTP ${res.status}) برگرداند.`);
      }

      if (!res.ok || data.error) {
        // Many third-party OpenAI-compatible endpoints or models do not support tool calling; retry once without tools
        if (includeTools && (res.status === 400 || res.status === 422) && providerInfo.provider === 'custom') {
          includeTools = false;
          step--;
          continue;
        }
        throw new Error(data.error?.message || `${providerInfo.labelFa} HTTP ${res.status}`);
      }

      const assistantMsg = data.choices?.[0]?.message;
      if (!assistantMsg) throw new Error(`Empty response from ${providerInfo.labelFa}`);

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
