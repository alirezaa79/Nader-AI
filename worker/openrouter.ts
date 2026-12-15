import { executeTool, getRegisteredTools } from './tools';
import { MemoryRow, MessageRow, OpenRouterContentPart, OpenRouterMessage, ToolContext } from './types';

export type ProviderKind = 'openrouter' | 'gemini' | 'groq' | 'openai' | 'workers-ai';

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
  model: string;
  history: MessageRow[];
  userContent: string | OpenRouterContentPart[];
  memories: MemoryRow[];
  toolCtx: ToolContext;
}): Promise<string> {
  const { apiKey, model, history, userContent, memories, toolCtx } = params;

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
  if (!cleanKey || model.startsWith('@cf/')) {
    return runWorkersAiFallback({
      model,
      systemPrompt,
      history,
      userContent,
      toolCtx,
    });
  }

  const providerInfo = detectProviderFromKey(cleanKey);
  if (providerInfo.provider === 'workers-ai') {
    return runWorkersAiFallback({
      model,
      systemPrompt,
      history,
      userContent,
      toolCtx,
    });
  }

  const effectiveModel =
    !model || model === 'openrouter/free' ? providerInfo.defaultModel : model;

  const messages: OpenRouterMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userContent },
  ];

  const tools = getRegisteredTools(toolCtx.env);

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

      const res = await fetch(providerInfo.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: effectiveModel,
          messages,
          tools,
          tool_choice: 'auto',
        }),
      });

      const rawText = await res.text();
      let data: OpenAICompatResponse;
      try {
        data = JSON.parse(rawText) as OpenAICompatResponse;
      } catch {
        throw new Error(`${providerInfo.labelFa} پاسخ غیرمعتبر (HTTP ${res.status}) برگرداند.`);
      }
      if (!res.ok || data.error) {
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
    // If Free Tier OpenRouter fails (e.g. OpenRouter down or missing key), fall back automatically to Cloudflare Workers AI
    if (!toolCtx.isByok) {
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
