import { deleteMemory, getOrCreateUser, incrementImageCount, saveMemory, saveWebApp } from '../db';
import { sendChatAction, sendPhotoBytes } from '../telegram';
import { ToolContext } from '../types';

export interface OpenRouterTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

function generateShortId(length = 8): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)) return true;
  return false;
}

function htmlToReadableText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getRegisteredTools(env: { TAVILY_API_KEY?: string }): OpenRouterTool[] {
  const tools: OpenRouterTool[] = [
    {
      type: 'function',
      function: {
        name: 'get_current_time',
        description: 'Returns the current UTC and Tehran (Asia/Tehran) date and time.',
        parameters: { type: 'object', properties: {}, required: [] },
      },
    },
    {
      type: 'function',
      function: {
        name: 'create_web_app',
        description:
          'Creates and hosts a complete, mobile-friendly single-file HTML/CSS/JS interactive web app or game with RTL Persian support when appropriate.',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short Persian or English title for the web app' },
            html: {
              type: 'string',
              description: 'Complete self-contained <!doctype html> document with inline <style> and <script>',
            },
          },
          required: ['title', 'html'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'generate_image',
        description:
          'Generates an image using Flux 1 Schnell and sends it directly to the user in Telegram. Always translate Persian requests into a rich English prompt.',
        parameters: {
          type: 'object',
          properties: {
            prompt: { type: 'string', description: 'Detailed English image generation prompt' },
          },
          required: ['prompt'],
        },
      },
    },
    {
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
    },
    {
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
    },
    {
      type: 'function',
      function: {
        name: 'fetch_webpage',
        description:
          'Fetches a public http/https webpage and extracts readable text (up to 8000 characters) for summarization or Q&A.',
        parameters: {
          type: 'object',
          properties: {
            url: { type: 'string', description: 'Public http or https URL to read' },
          },
          required: ['url'],
        },
      },
    },
  ];

  if (env.TAVILY_API_KEY) {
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
  }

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
    case 'get_current_time': {
      const now = new Date();
      const tehran = new Intl.DateTimeFormat('fa-IR', {
        timeZone: 'Asia/Tehran',
        dateStyle: 'full',
        timeStyle: 'medium',
      }).format(now);
      return JSON.stringify({ utc: now.toISOString(), tehran });
    }

    case 'create_web_app': {
      const title = String(args.title || 'وب‌اپ تعاملی').slice(0, 80);
      const html = String(args.html || '');
      if (!html.includes('<html') && !html.includes('<!doctype') && !html.includes('<!DOCTYPE')) {
        return JSON.stringify({ error: 'HTML document must be complete and self-contained.' });
      }
      const id = generateShortId(8);
      await saveWebApp(ctx.env.DB, id, ctx.chatId, title, html);
      const appUrl = `${ctx.workerOrigin}/app/${id}`;
      ctx.createdApps.push({ id, title, url: appUrl });
      return JSON.stringify({ ok: true, id, title, url: appUrl });
    }

    case 'generate_image': {
      const user = await getOrCreateUser(ctx.env.DB, ctx.chatId);
      const imageLimit = Number(ctx.env.FREE_IMAGE_LIMIT || '3');
      if (!ctx.isAdmin && !ctx.isByok && user.image_count >= imageLimit) {
        return JSON.stringify({
          error: `سهمیه روزانه ساخت تصویر رایگان (${imageLimit} تصویر) به پایان رسیده است.`,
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
    }

    case 'save_memory': {
      const fact = String(args.fact || '').trim().slice(0, 300);
      if (!fact) return JSON.stringify({ error: 'Fact cannot be empty' });
      const id = await saveMemory(ctx.env.DB, ctx.chatId, fact);
      return JSON.stringify({ ok: true, id, fact });
    }

    case 'delete_memory': {
      const id = Number(args.id);
      if (!id) return JSON.stringify({ error: 'Invalid memory id' });
      const deleted = await deleteMemory(ctx.env.DB, id, ctx.chatId);
      return JSON.stringify({ ok: deleted, id });
    }

    case 'fetch_webpage': {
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
    }

    case 'web_search': {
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
    }

    default:
      return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
}
