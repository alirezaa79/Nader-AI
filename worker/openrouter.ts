import { executeTool, getRegisteredTools } from './tools';
import { MemoryRow, MessageRow, OpenRouterContentPart, OpenRouterMessage, ToolContext } from './types';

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

  const messages: OpenRouterMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userContent },
  ];

  const tools = getRegisteredTools(toolCtx.env);

  for (let step = 0; step < 5; step++) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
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
      throw new Error(data.error?.message || `OpenRouter HTTP ${res.status}`);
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
