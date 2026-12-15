import React, { useMemo, useRef, useState } from 'react';
import {
  Database,
  ExternalLink,
  ImagePlus,
  Mic,
  Send,
  ShieldAlert,
  Trash2,
  Wrench,
} from 'lucide-react';
import { getActiveUser, roleToChatId, runDeterministicSlashCommand } from '../data/simulatedStore';
import { t } from '../i18n/translations';
import {
  Language,
  PhaseNumber,
  SimApp,
  SimMessage,
  SimRole,
  SimulatedD1Store,
  WorkerConfig,
} from '../types/studio';
import { WebAppModal } from './WebAppModal';

interface SimulatorViewProps {
  lang: Language;
  phase: PhaseNumber;
  role: SimRole;
  config: WorkerConfig;
  store: SimulatedD1Store;
  onUpdateStore: (next: SimulatedD1Store) => void;
  onNavigateMiniApp: () => void;
}

type DbTab = 'users' | 'messages' | 'apps' | 'memories' | 'settings';

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  lang,
  phase,
  role,
  config,
  store,
  onUpdateStore,
  onNavigateMiniApp,
}) => {
  const copy = t(lang);
  const [input, setInput] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [dbTab, setDbTab] = useState<DbTab>('users');
  const [previewApp, setPreviewApp] = useState<SimApp | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeUser = getActiveUser(store, role, config);
  const chatId = roleToChatId(role, config.adminId);
  const userMessages = useMemo(
    () => store.messages.filter((m) => m.chat_id === chatId),
    [store.messages, chatId]
  );

  const freeLimit = store.settings.FREE_DAILY_LIMIT || config.freeDailyLimit;
  const isAdmin = role === 'admin';
  const isByok = activeUser.tier === 'byok';

  const quickCommands = useMemo(() => {
    const cmds = ['/start', '/status', '/model', '/setkey sk-or-v1-demo1234567890abcdef', '/delkey', '/clear'];
    if (phase >= 2) cmds.push('/myapps');
    if (phase >= 4) cmds.push('/memories');
    if (phase >= 5) cmds.push('/panel');
    if (isAdmin) cmds.push('/stats');
    return cmds;
  }, [phase, isAdmin]);

  const nowTime = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  const handleSendText = async (overrideText?: string, isVoice = false) => {
    const raw = (overrideText ?? input).trim();
    if ((!raw && !pendingPhoto) || isSending) return;

    setErrorBanner(null);
    if (!overrideText) setInput('');

    // Phase 5 ban check
    if (phase >= 5 && activeUser.is_banned) {
      const nextStore = structuredClone(store);
      nextStore.messages.push({
        id: `bot-${Date.now()}`,
        chat_id: chatId,
        role: 'assistant',
        content: 'دسترسی شما به این ربات مسدود شده است.',
        timestamp: nowTime(),
      });
      onUpdateStore(nextStore);
      return;
    }

    // 1. Slash commands run deterministically just like the Worker
    if (raw.startsWith('/')) {
      const cmdResult = runDeterministicSlashCommand({
        rawCommand: raw,
        store,
        role,
        phase,
        config,
      });

      const nextStore = cmdResult.nextStore;
      if (!cmdResult.deleteUserMessage) {
        nextStore.messages.push({
          id: `usr-${Date.now()}`,
          chat_id: chatId,
          role: 'user',
          content: raw,
          timestamp: nowTime(),
        });
      } else {
        nextStore.messages.push({
          id: `usr-del-${Date.now()}`,
          chat_id: chatId,
          role: 'user',
          content: copy.simulator.deletedNotice,
          timestamp: nowTime(),
          deleted: true,
        });
      }

      for (const reply of cmdResult.botReplies) {
        nextStore.messages.push({
          id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          chat_id: chatId,
          role: 'assistant',
          content: reply.content,
          inlineButtons: reply.inlineButtons,
          timestamp: nowTime(),
        });
      }

      onUpdateStore(nextStore);
      return;
    }

    // 2. Daily free limit check
    if (!isAdmin && !isByok && activeUser.daily_count >= freeLimit) {
      const nextStore = structuredClone(store);
      nextStore.messages.push(
        {
          id: `usr-${Date.now()}`,
          chat_id: chatId,
          role: 'user',
          content: raw,
          timestamp: nowTime(),
        },
        {
          id: `bot-${Date.now() + 1}`,
          chat_id: chatId,
          role: 'assistant',
          content: `سهمیه رایگان امروز شما (${freeLimit} پیام) به پایان رسیده است. سهمیه فردا ریست می‌شود یا می‌توانید با /setkey کلید OpenRouter خود را وارد کنید.`,
          timestamp: nowTime(),
        }
      );
      onUpdateStore(nextStore);
      return;
    }

    // 3. Natural language / Multimodal turn -> Server-side Gemini agent with Tools
    const photoCopy = pendingPhoto;
    setPendingPhoto(null);

    const workingStore = structuredClone(store);
    const userMsg: SimMessage = {
      id: `usr-${Date.now()}`,
      chat_id: chatId,
      role: 'user',
      content: isVoice ? `🎙 [ویس شبیه‌سازی‌شده]: ${raw}` : raw || 'این تصویر را بررسی کن.',
      timestamp: nowTime(),
      mediaType: isVoice ? 'voice' : photoCopy ? 'photo' : undefined,
      mediaPreview: photoCopy ?? undefined,
    };
    workingStore.messages.push(userMsg);
    onUpdateStore(workingStore);
    setIsSending(true);

    try {
      const historyPayload = userMessages
        .filter((m) => !m.deleted)
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      const memoriesPayload =
        phase >= 4
          ? workingStore.memories
              .filter((m) => m.chat_id === chatId)
              .slice(-20)
              .map((m) => ({ id: m.id, content: m.content }))
          : [];

      const canGenerateImage =
        isAdmin || isByok || activeUser.image_count < (config.freeImageLimit || 3);

      const res = await fetch('/api/simulate/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: raw || 'این تصویر را بررسی کن و به فارسی توضیح بده.',
          history: historyPayload,
          memories: memoriesPayload,
          phase,
          imageDataUrl: phase >= 3 ? photoCopy ?? undefined : undefined,
          enableTavily: config.enableTavily,
          canGenerateImage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const finalStore = structuredClone(workingStore);
      const u = finalStore.users.find((x) => x.chat_id === chatId);
      if (u && !isAdmin && !isByok) {
        u.daily_count += 1;
      }

      const inlineButtons: SimMessage['inlineButtons'] = [];
      const today = new Date().toISOString().slice(0, 10);

      if (Array.isArray(data.createdApps)) {
        for (const app of data.createdApps) {
          finalStore.apps.unshift({
            id: app.id,
            chat_id: chatId,
            title: app.title,
            html: app.html,
            created_at: today,
          });
          inlineButtons.push([{ text: `🚀 اجرای ${app.title}`, webAppId: app.id }]);
        }
      }

      if (Array.isArray(data.addedMemories)) {
        let maxId = finalStore.memories.reduce((acc, m) => Math.max(acc, m.id), 100);
        for (const mem of data.addedMemories) {
          maxId += 1;
          finalStore.memories.unshift({
            id: maxId,
            chat_id: chatId,
            content: mem.fact,
            created_at: today,
          });
        }
      }

      if (Array.isArray(data.deletedMemoryIds) && data.deletedMemoryIds.length > 0) {
        const delSet = new Set<number>(data.deletedMemoryIds);
        finalStore.memories = finalStore.memories.filter((m) => !delSet.has(m.id));
      }

      if (Array.isArray(data.generatedImages)) {
        for (const img of data.generatedImages) {
          if (u && !isAdmin && !isByok) u.image_count += 1;
          finalStore.messages.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            chat_id: chatId,
            role: 'assistant',
            content: `تصویر ساخته‌شده برای: ${img.prompt}`,
            mediaType: 'generated_image',
            mediaPreview: img.dataUrl,
            timestamp: nowTime(),
          });
        }
      }

      finalStore.messages.push({
        id: `bot-${Date.now()}`,
        chat_id: chatId,
        role: 'assistant',
        content: data.reply,
        toolCalls: data.toolEvents?.length ? data.toolEvents : undefined,
        inlineButtons: inlineButtons.length ? inlineButtons : undefined,
        timestamp: nowTime(),
      });

      onUpdateStore(finalStore);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Simulation request failed');
    } finally {
      setIsSending(false);
    }
  };

  const handleInlineCallback = (btn: {
    text: string;
    callbackData?: string;
    webAppId?: string;
  }) => {
    if (btn.webAppId) {
      const app = store.apps.find((a) => a.id === btn.webAppId);
      if (app) setPreviewApp(app);
      return;
    }
    if (!btn.callbackData) return;

    if (btn.callbackData === 'open_panel') {
      onNavigateMiniApp();
      return;
    }

    const nextStore = structuredClone(store);
    const u = nextStore.users.find((x) => x.chat_id === chatId);

    if (btn.callbackData.startsWith('model:') && u) {
      const modelId = btn.callbackData.slice('model:'.length);
      u.model = modelId;
      nextStore.messages.push({
        id: `bot-${Date.now()}`,
        chat_id: chatId,
        role: 'assistant',
        content: `مدل فعال به ${modelId} تغییر یافت.`,
        timestamp: nowTime(),
      });
    } else if (btn.callbackData.startsWith('delapp:')) {
      const id = btn.callbackData.slice('delapp:'.length);
      nextStore.apps = nextStore.apps.filter((a) => a.id !== id);
      nextStore.messages.push({
        id: `bot-${Date.now()}`,
        chat_id: chatId,
        role: 'assistant',
        content: `وب‌اپ ${id} حذف شد.`,
        timestamp: nowTime(),
      });
    } else if (btn.callbackData.startsWith('delmem:')) {
      const id = Number(btn.callbackData.slice('delmem:'.length));
      nextStore.memories = nextStore.memories.filter((m) => m.id !== id);
      nextStore.messages.push({
        id: `bot-${Date.now()}`,
        chat_id: chatId,
        role: 'assistant',
        content: `حافظه #${id} حذف شد.`,
        timestamp: nowTime(),
      });
    }

    onUpdateStore(nextStore);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPendingPhoto(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-6 items-stretch">
      {/* Left/Primary: Telegram Chat Window */}
      <section className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden min-h-[640px] max-h-[760px]">
        {/* Telegram Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              AI
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                Cloudflare Agent Bot
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {copy.simulator.headerSub} · Phase {phase}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap shrink-0">
            {isAdmin || isByok
              ? `${activeUser.daily_count} / ∞`
              : `${activeUser.daily_count} / ${freeLimit}`}
          </div>
        </div>

        {/* Quick Command Strip */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto bg-slate-50/40 dark:bg-slate-950/30">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {copy.simulator.quickCommands}
          </span>
          {quickCommands.map((cmd) => (
            <button
              key={cmd}
              onClick={() => handleSendText(cmd)}
              disabled={isSending}
              dir="ltr"
              className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-slate-700 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              {cmd.startsWith('/setkey') ? '/setkey demo' : cmd}
            </button>
          ))}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 bg-slate-50 dark:bg-slate-950/60">
          {userMessages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div
                key={m.id}
                className={`flex flex-col max-w-[85%] ${
                  isUser ? 'self-end items-end' : 'self-start items-start'
                }`}
              >
                <div
                  dir="auto"
                  className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.deleted
                      ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 italic text-xs'
                      : isUser
                        ? 'bg-sky-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.mediaPreview && (
                    <img
                      src={m.mediaPreview}
                      alt={m.content}
                      referrerPolicy="no-referrer"
                      className="max-w-[260px] rounded-lg mb-2 border border-black/10"
                    />
                  )}
                  {m.content}

                  {m.toolCalls && m.toolCalls.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-1">
                      {m.toolCalls.map((tc, i) => (
                        <div
                          key={i}
                          dir="ltr"
                          className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400"
                        >
                          <Wrench className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {tc.name}
                          </span>
                          <span>→</span>
                          <span className="truncate">{tc.resultSummary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {m.inlineButtons && m.inlineButtons.length > 0 && (
                  <div className="mt-1.5 flex flex-col gap-1 w-full">
                    {m.inlineButtons.map((row, rIdx) => (
                      <div key={rIdx} className="flex gap-1.5">
                        {row.map((btn, bIdx) => (
                          <button
                            key={bIdx}
                            onClick={() => handleInlineCallback(btn)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-sky-700 dark:text-sky-300 transition-colors whitespace-nowrap"
                          >
                            <span>{btn.text}</span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                <span className="text-[10px] font-mono tabular-nums text-slate-400 mt-1 px-1">
                  {m.timestamp}
                </span>
              </div>
            );
          })}

          {isSending && (
            <div className="self-start text-xs text-slate-500 dark:text-slate-400 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              {copy.simulator.thinking}
            </div>
          )}

          {errorBanner && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorBanner}</span>
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-2">
          {pendingPhoto && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              <span className="text-slate-700 dark:text-slate-200 truncate">
                {lang === 'fa' ? 'تصویر آماده ارسال (Vision)' : 'Image attached for Vision'}
              </span>
              <button
                onClick={() => setPendingPhoto(null)}
                className="text-rose-600 dark:text-rose-400 hover:underline shrink-0"
              >
                {lang === 'fa' ? 'حذف' : 'Remove'}
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendText();
            }}
            className="flex items-center gap-2"
          >
            {phase >= 3 && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={copy.simulator.uploadPhoto}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSendText(copy.simulator.voiceSampleText, true)}
                  disabled={isSending}
                  title={copy.simulator.simVoice}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </>
            )}

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.simulator.placeholder}
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />

            <button
              type="submit"
              disabled={isSending || (!input.trim() && !pendingPhoto)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{copy.simulator.send}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Right: Live D1 Database Inspector */}
      <aside className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden min-h-[640px] max-h-[760px]">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Database className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>{copy.simulator.inspectorTitle}</span>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">SQLite D1</span>
        </div>

        <div className="flex items-center gap-1 p-1.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
          {(['users', 'messages', 'apps', 'memories', 'settings'] as DbTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setDbTab(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                dbTab === tab
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {copy.simulator.tables[tab]}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto p-3 text-xs">
          {dbTab === 'users' && (
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 px-2 text-start font-medium">chat_id</th>
                  <th className="py-2 px-2 text-start font-medium">tier</th>
                  <th className="py-2 px-2 text-start font-medium">model</th>
                  <th className="py-2 px-2 text-end font-medium">daily</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {store.users.map((u) => (
                  <tr key={u.chat_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-2 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {u.chat_id}
                    </td>
                    <td className="py-2 px-2 font-mono">
                      {u.is_banned ? 'banned' : u.tier}
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-600 dark:text-slate-400 max-w-[130px] truncate">
                      {u.model || store.settings.DEFAULT_MODEL}
                    </td>
                    <td className="py-2 px-2 text-end font-mono tabular-nums">
                      {u.daily_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {dbTab === 'messages' && (
            <div className="flex flex-col gap-2">
              {userMessages.length === 0 ? (
                <div className="text-center py-8 text-slate-400">{copy.simulator.emptyTable}</div>
              ) : (
                userMessages.slice(-12).map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-1">
                      <span>{m.role}</span>
                      <span className="tabular-nums">{m.timestamp}</span>
                    </div>
                    <div className="text-slate-800 dark:text-slate-200 line-clamp-2">{m.content}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {dbTab === 'apps' && (
            <div className="flex flex-col gap-2">
              {store.apps.length === 0 ? (
                <div className="text-center py-8 text-slate-400">{copy.simulator.emptyTable}</div>
              ) : (
                store.apps.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {app.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500" dir="ltr">
                        /app/{app.id} · chat {app.chat_id}
                      </div>
                    </div>
                    <button
                      onClick={() => setPreviewApp(app)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-medium shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{lang === 'fa' ? 'اجرا' : 'Run'}</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {dbTab === 'memories' && (
            <div className="flex flex-col gap-2">
              {store.memories.length === 0 ? (
                <div className="text-center py-8 text-slate-400">{copy.simulator.emptyTable}</div>
              ) : (
                store.memories.map((mem) => (
                  <div
                    key={mem.id}
                    className="flex items-start justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                        #{mem.id}
                      </span>{' '}
                      <span className="text-slate-800 dark:text-slate-200">{mem.content}</span>
                    </div>
                    <button
                      onClick={() => {
                        const nextStore = structuredClone(store);
                        nextStore.memories = nextStore.memories.filter((x) => x.id !== mem.id);
                        onUpdateStore(nextStore);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {dbTab === 'settings' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="font-mono text-slate-600 dark:text-slate-400">FREE_DAILY_LIMIT</span>
                <span className="font-mono font-semibold tabular-nums">{store.settings.FREE_DAILY_LIMIT}</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="font-mono text-slate-600 dark:text-slate-400">DEFAULT_MODEL</span>
                <span className="font-mono font-semibold">{store.settings.DEFAULT_MODEL}</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      <WebAppModal
        app={previewApp}
        onClose={() => setPreviewApp(null)}
        closeLabel={copy.simulator.closeModal}
      />
    </div>
  );
};
