import React, { useMemo, useState } from 'react';
import { Code2, Eye, ShieldCheck } from 'lucide-react';
import { getActiveUser, POPULAR_OPENROUTER_MODELS, roleToChatId } from '../data/simulatedStore';
import { generatePanelTs } from '../generator/panelTemplate';
import { t } from '../i18n/translations';
import { Language, SimApp, SimRole, SimulatedD1Store, WorkerConfig } from '../types/studio';
import { WebAppModal } from './WebAppModal';

interface MiniAppViewProps {
  lang: Language;
  role: SimRole;
  config: WorkerConfig;
  store: SimulatedD1Store;
  onUpdateStore: (next: SimulatedD1Store) => void;
}

type MiniTab = 'overview' | 'models' | 'apps' | 'memories' | 'admin';

export const MiniAppView: React.FC<MiniAppViewProps> = ({
  lang,
  role,
  config,
  store,
  onUpdateStore,
}) => {
  const copy = t(lang);
  const [miniTab, setMiniTab] = useState<MiniTab>('overview');
  const [showSource, setShowSource] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [previewApp, setPreviewApp] = useState<SimApp | null>(null);

  const [adminLimit, setAdminLimit] = useState(String(store.settings.FREE_DAILY_LIMIT));
  const [adminModel, setAdminModel] = useState(store.settings.DEFAULT_MODEL);
  const [banChatId, setBanChatId] = useState('');

  const chatId = roleToChatId(role, config.adminId);
  const activeUser = getActiveUser(store, role, config);
  const isAdmin = role === 'admin';
  const isByok = activeUser.tier === 'byok';
  const freeLimit = store.settings.FREE_DAILY_LIMIT || config.freeDailyLimit;
  const activeModel =
    (isByok || isAdmin) && activeUser.model
      ? activeUser.model
      : store.settings.DEFAULT_MODEL || config.defaultModel;

  const userApps = useMemo(
    () => store.apps.filter((a) => a.chat_id === chatId),
    [store.apps, chatId]
  );
  const userMemories = useMemo(
    () => store.memories.filter((m) => m.chat_id === chatId),
    [store.memories, chatId]
  );

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const handleSaveKey = () => {
    const trimmed = apiKeyInput.trim();
    const valid =
      trimmed.length >= 12 &&
      (trimmed.startsWith('sk-or-') ||
        trimmed.startsWith('AIza') ||
        trimmed.startsWith('gsk_') ||
        trimmed.startsWith('sk-'));
    if (!valid) {
      notify('فرمت کلید معتبر نیست (AIza / gsk_ / sk-or- / sk-)');
      return;
    }
    const next = structuredClone(store);
    const u = next.users.find((x) => x.chat_id === chatId);
    if (u) {
      u.tier = 'byok';
      u.key_masked = `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
    }
    setApiKeyInput('');
    onUpdateStore(next);
    notify('کلید با رمزنگاری AES-GCM ذخیره شد');
  };

  const handleDeleteKey = () => {
    const next = structuredClone(store);
    const u = next.users.find((x) => x.chat_id === chatId);
    if (u) {
      u.tier = 'free';
      u.key_masked = null;
      u.model = null;
    }
    onUpdateStore(next);
    notify('کلید حذف شد و حساب به حالت رایگان برگشت');
  };

  const handleSelectModel = (modelId: string) => {
    const next = structuredClone(store);
    const u = next.users.find((x) => x.chat_id === chatId);
    if (u) u.model = modelId;
    onUpdateStore(next);
    notify(`مدل فعال به ${modelId} تغییر یافت`);
  };

  const handleSaveAdminSettings = () => {
    const next = structuredClone(store);
    const parsedLimit = Math.max(1, Number(adminLimit) || 15);
    next.settings.FREE_DAILY_LIMIT = parsedLimit;
    next.settings.DEFAULT_MODEL = adminModel.trim() || 'openrouter/free';
    onUpdateStore(next);
    notify('تنظیمات سراسری بدون نیاز به دیپلوی مجدد ذخیره شد');
  };

  const handleBanToggle = (banned: boolean) => {
    const targetId = Number(banChatId);
    if (!targetId) return notify('آیدی عددی کاربر را وارد کنید');
    const next = structuredClone(store);
    const u = next.users.find((x) => x.chat_id === targetId);
    if (!u) return notify('کاربر با این آیدی یافت نشد');
    u.is_banned = banned;
    onUpdateStore(next);
    notify(banned ? `کاربر ${targetId} مسدود شد` : `مسدودیت کاربر ${targetId} رفع شد`);
  };

  const panelSource = useMemo(() => generatePanelTs(), []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
      {/* Left: Telegram Mini App Frame */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {copy.miniapp.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{copy.miniapp.subtitle}</p>
          </div>
          <button
            onClick={() => setShowSource((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {showSource ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
            <span>{showSource ? copy.miniapp.backToPreview : copy.miniapp.viewSource}</span>
          </button>
        </div>

        {showSource ? (
          <pre
            dir="ltr"
            className="p-4 text-xs font-mono bg-slate-950 text-slate-100 max-h-[640px] overflow-auto whitespace-pre"
          >
            {panelSource}
          </pre>
        ) : (
          <div dir="rtl" className="p-5 bg-slate-50 dark:bg-slate-950 flex flex-col gap-4 relative">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                  پنل مدیریت دستیار هوشمند
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  شناسه: {chatId} {isAdmin ? '· مدیر سیستم' : ''}
                </div>
              </div>
            </div>

            {/* Mini App Tabs */}
            <div className="flex gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
              {(
                [
                  ['overview', 'وضعیت و کلید'],
                  ['models', 'مدل‌ها'],
                  ['apps', 'وب‌اپ‌ها'],
                  ['memories', 'حافظه'],
                  ...(isAdmin ? [['admin', 'پنل مدیریت']] : []),
                ] as Array<[MiniTab, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setMiniTab(key)}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    miniTab === key
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Tab: Overview */}
            {miniTab === 'overview' && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">سطح دسترسی:</span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    {isAdmin
                      ? 'ادمین (نامحدود)'
                      : isByok
                        ? 'BYOK اختصاصی (نامحدود)'
                        : 'رایگان روزانه'}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">مدل فعال:</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100" dir="ltr">
                    {activeModel}
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">مصرف امروز</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {isAdmin || isByok
                        ? `${activeUser.daily_count} / نامحدود`
                        : `${activeUser.daily_count} / ${freeLimit}`}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-600 transition-all"
                      style={{
                        width:
                          isAdmin || isByok
                            ? '100%'
                            : `${Math.min(100, Math.round((activeUser.daily_count / freeLimit) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <hr className="border-slate-200 dark:border-slate-800" />

                <div className="flex flex-col gap-2.5">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    کلید اختصاصی OpenRouter (BYOK)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {activeUser.key_masked
                      ? `کلید فعال: ${activeUser.key_masked}`
                      : 'کلیدی ثبت نشده است (در حال استفاده از سهمیه رایگان)'}
                  </div>
                  <input
                    type="password"
                    dir="ltr"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="sk-or-v1-..."
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveKey}
                      className="flex-1 py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                    >
                      ذخیره امن کلید
                    </button>
                    {activeUser.key_masked && (
                      <button
                        onClick={handleDeleteKey}
                        className="py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                      >
                        حذف کلید
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Models */}
            {miniTab === 'models' && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {isByok || isAdmin
                    ? 'مدل مورد نظر خود را برای گفتگو انتخاب کنید:'
                    : 'برای انتخاب مدل دلخواه، ابتدا در تب «وضعیت و کلید» کلید BYOK خود را ثبت کنید.'}
                </div>
                <input
                  type="search"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder="جستجوی مدل (claude, gpt, gemini, deepseek)..."
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
                <div className="flex flex-col gap-2">
                  {POPULAR_OPENROUTER_MODELS.filter(
                    (m) =>
                      !modelSearch.trim() ||
                      m.id.toLowerCase().includes(modelSearch.toLowerCase()) ||
                      m.name.toLowerCase().includes(modelSearch.toLowerCase())
                  ).map((m) => {
                    const selected = activeModel === m.id;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {m.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500" dir="ltr">
                            {m.id}
                          </div>
                        </div>
                        <button
                          disabled={(!isByok && !isAdmin) || selected}
                          onClick={() => handleSelectModel(m.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                            selected
                              ? 'bg-sky-600 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40'
                          }`}
                        >
                          {selected ? 'فعال' : 'انتخاب'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab: Apps */}
            {miniTab === 'apps' && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-2.5">
                {userApps.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    هنوز وب‌اپی نساخته‌اید. از شبیه‌ساز ربات بخواهید یک بازی یا ابزار بسازد!
                  </div>
                ) : (
                  userApps.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {app.title}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500" dir="ltr">
                          /app/{app.id}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => setPreviewApp(app)}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold"
                        >
                          اجرا
                        </button>
                        <button
                          onClick={() => {
                            const next = structuredClone(store);
                            next.apps = next.apps.filter((a) => a.id !== app.id);
                            onUpdateStore(next);
                            notify('وب‌اپ حذف شد');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab: Memories */}
            {miniTab === 'memories' && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-2.5">
                {userMemories.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    هیچ خاطره‌ای ثبت نشده است.
                  </div>
                ) : (
                  userMemories.map((mem) => (
                    <div
                      key={mem.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <span className="text-xs text-slate-800 dark:text-slate-200">{mem.content}</span>
                      <button
                        onClick={() => {
                          const next = structuredClone(store);
                          next.memories = next.memories.filter((m) => m.id !== mem.id);
                          onUpdateStore(next);
                          notify('حافظه حذف شد');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold shrink-0"
                      >
                        حذف
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab: Admin */}
            {miniTab === 'admin' && isAdmin && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">کل کاربران</div>
                    <div className="text-base font-bold font-mono tabular-nums">{store.users.length}</div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">کاربران BYOK</div>
                    <div className="text-base font-bold font-mono tabular-nums">
                      {store.users.filter((u) => u.tier === 'byok').length}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">فعال امروز</div>
                    <div className="text-base font-bold font-mono tabular-nums">
                      {store.users.filter((u) => u.daily_count > 0).length}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">وب‌اپ‌های ساخته‌شده</div>
                    <div className="text-base font-bold font-mono tabular-nums">{store.apps.length}</div>
                  </div>
                </div>

                <hr className="border-slate-200 dark:border-slate-800" />

                <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
                  <span>سقف پیام روزانه رایگان (پویا در D1)</span>
                  <input
                    type="number"
                    dir="ltr"
                    value={adminLimit}
                    onChange={(e) => setAdminLimit(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
                  <span>مدل پیش‌فرض کاربران رایگان</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={adminModel}
                    onChange={(e) => setAdminModel(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                </label>

                <button
                  onClick={handleSaveAdminSettings}
                  className="py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                >
                  ذخیره تنظیمات سراسری
                </button>

                <hr className="border-slate-200 dark:border-slate-800" />

                <div className="flex flex-col gap-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    مدیریت مسدودسازی کاربر (chat_id)
                  </div>
                  <input
                    type="number"
                    dir="ltr"
                    value={banChatId}
                    onChange={(e) => setBanChatId(e.target.value)}
                    placeholder="11002233"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleBanToggle(true)}
                      className="flex-1 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                    >
                      مسدود کردن
                    </button>
                    <button
                      onClick={() => handleBanToggle(false)}
                      className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                    >
                      رفع مسدودیت
                    </button>
                  </div>
                </div>
              </div>
            )}

            {toast && (
              <div className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs text-center">
                {toast}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Right: Security & Architecture Context */}
      <aside className="flex flex-col gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>{copy.miniapp.hmacTitle}</span>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {copy.miniapp.hmacDesc}
        </p>

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">{copy.miniapp.activeAs}</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {copy.toolbar.roles[role]}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">chat_id:</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">{chatId}</span>
          </div>
        </div>

        {!isAdmin && (
          <p className="text-xs leading-relaxed text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-lg p-3">
            {copy.miniapp.switchRoleHint}
          </p>
        )}

        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-col gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="font-semibold text-slate-700 dark:text-slate-300">
            Worker Endpoints (Phase 5)
          </div>
          <code dir="ltr" className="font-mono text-[11px]">GET /panel</code>
          <code dir="ltr" className="font-mono text-[11px]">GET /api/me</code>
          <code dir="ltr" className="font-mono text-[11px]">POST /api/settings</code>
          <code dir="ltr" className="font-mono text-[11px]">GET /api/models</code>
          <code dir="ltr" className="font-mono text-[11px]">GET|DELETE /api/apps</code>
          <code dir="ltr" className="font-mono text-[11px]">GET|DELETE /api/memories</code>
          <code dir="ltr" className="font-mono text-[11px]">GET /api/admin/stats</code>
          <code dir="ltr" className="font-mono text-[11px]">POST /api/admin/settings</code>
          <code dir="ltr" className="font-mono text-[11px]">POST /api/admin/ban</code>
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
