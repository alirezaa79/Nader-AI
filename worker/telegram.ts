import { TelegramInlineButton } from './types';

function apiUrl(token: string, method: string): string {
  return `https://api.telegram.org/bot${token}/${method}`;
}

export function splitTelegramMessage(text: string, maxLength = 4000): string[] {
  if (text.length <= maxLength) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLength) {
    let cut = remaining.lastIndexOf('\n', maxLength);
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

  const fileRes = await fetch(`https://api.telegram.org/file/bot${token}/${metaJson.result.file_path}`);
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
  form.append('photo', new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' }), 'generated.png');
  if (caption) form.append('caption', caption.slice(0, 1000));

  const res = await fetch(apiUrl(token, 'sendPhoto'), {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Telegram sendPhoto failed: ${res.status}`);
  }
}
