import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Download, Globe, Moon, RotateCcw, Sun } from 'lucide-react';
import { BuilderView } from './components/BuilderView';
import { DeployView } from './components/DeployView';
import { MiniAppView } from './components/MiniAppView';
import { SimulatorView } from './components/SimulatorView';
import {
  createInitialStore,
  loadStore,
  loadWorkerConfig,
  saveStore,
  saveWorkerConfig,
} from './data/simulatedStore';
import { generateWorkerFiles } from './generator/workerTemplates';
import { t } from './i18n/translations';
import {
  Language,
  PhaseNumber,
  SimRole,
  SimulatedD1Store,
  StudioView,
  ThemeMode,
  WorkerConfig,
} from './types/studio';

export default function App() {
  const [lang, setLang] = useState<Language>('fa');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [view, setView] = useState<StudioView>('builder');
  const [phase, setPhase] = useState<PhaseNumber>(5);
  const [role, setRole] = useState<SimRole>('free');
  const [config, setConfig] = useState<WorkerConfig>(() => loadWorkerConfig());
  const [store, setStore] = useState<SimulatedD1Store>(() => loadStore(loadWorkerConfig()));
  const [isExporting, setIsExporting] = useState(false);

  const copy = t(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const handleConfigChange = (next: WorkerConfig) => {
    setConfig(next);
    saveWorkerConfig(next);
  };

  const handleStoreChange = (next: SimulatedD1Store) => {
    setStore(next);
    saveStore(next);
  };

  const handleResetStore = () => {
    const fresh = createInitialStore(config);
    handleStoreChange(fresh);
  };

  const generatedFiles = useMemo(() => generateWorkerFiles(phase, config), [phase, config]);

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();
      for (const file of generatedFiles) {
        zip.file(file.path, file.content);
      }
      zip.file(
        'tsconfig.json',
        JSON.stringify(
          {
            compilerOptions: {
              target: 'ES2022',
              module: 'ESNext',
              moduleResolution: 'Bundler',
              strict: true,
              types: ['@cloudflare/workers-types'],
            },
            include: ['src/**/*'],
          },
          null,
          2
        )
      );
      zip.file(
        'package.json',
        JSON.stringify(
          {
            name: config.workerName || 'telegram-agent-worker',
            version: '1.0.0',
            private: true,
            scripts: {
              dev: 'wrangler dev',
              deploy: 'wrangler deploy',
            },
            devDependencies: {
              '@cloudflare/workers-types': '^4.20250101.0',
              wrangler: '^4.0.0',
            },
          },
          null,
          2
        )
      );

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${config.workerName || 'telegram-agent'}-phase-${phase}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  const navItems: Array<{ id: StudioView; label: string }> = [
    { id: 'builder', label: copy.nav.builder },
    { id: 'simulator', label: copy.nav.simulator },
    { id: 'miniapp', label: copy.nav.miniapp },
    { id: 'deploy', label: copy.nav.deploy },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setView('builder')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 text-start"
          >
            {copy.brand}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-sky-600 text-sky-700 dark:text-sky-400 font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleExportZip}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? copy.exporting : copy.exportZip}</span>
          </button>
        </div>

        {/* Mobile Nav Strip */}
        <div className="md:hidden flex items-center gap-2 px-4 pb-3 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                view === item.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Sub-Toolbar */}
      <div className="bg-white/70 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {copy.toolbar.phaseLabel}
            </span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {([1, 2, 3, 4, 5] as PhaseNumber[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPhase(p)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                    phase === p
                      ? 'bg-white dark:bg-slate-950 text-sky-700 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {copy.toolbar.phasePrefix} {p}
                </button>
              ))}
            </div>
            <span className="hidden xl:inline text-xs text-slate-500 dark:text-slate-400">
              <span aria-hidden="true">·</span> {copy.phases[phase].title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['free', 'byok', 'admin'] as SimRole[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    role === r
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {copy.toolbar.roles[r]}
                </button>
              ))}
            </div>

            <button
              onClick={handleResetStore}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{copy.toolbar.resetDb}</span>
            </button>

            <button
              onClick={() => setLang((l) => (l === 'fa' ? 'en' : 'fa'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{copy.toolbar.langSwitch}</span>
            </button>

            <button
              onClick={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? copy.toolbar.themeDark : copy.toolbar.themeLight}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              <span>{theme === 'light' ? copy.toolbar.themeDark : copy.toolbar.themeLight}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {view === 'builder' && (
          <BuilderView
            lang={lang}
            phase={phase}
            files={generatedFiles}
            config={config}
            onChangeConfig={handleConfigChange}
          />
        )}
        {view === 'simulator' && (
          <SimulatorView
            lang={lang}
            phase={phase}
            role={role}
            config={config}
            store={store}
            onUpdateStore={handleStoreChange}
            onNavigateMiniApp={() => setView('miniapp')}
          />
        )}
        {view === 'miniapp' && (
          <MiniAppView
            lang={lang}
            role={role}
            config={config}
            store={store}
            onUpdateStore={handleStoreChange}
          />
        )}
        {view === 'deploy' && (
          <DeployView
            lang={lang}
            phase={phase}
            config={config}
            onChangeConfig={handleConfigChange}
          />
        )}
      </main>
    </div>
  );
}
