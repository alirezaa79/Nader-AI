import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree } from 'lucide-react';
import { t } from '../i18n/translations';
import { GeneratedFile, Language, PhaseNumber, WorkerConfig } from '../types/studio';

interface BuilderViewProps {
  lang: Language;
  phase: PhaseNumber;
  files: GeneratedFile[];
  config: WorkerConfig;
  onChangeConfig: (next: WorkerConfig) => void;
}

export const BuilderView: React.FC<BuilderViewProps> = ({
  lang,
  phase,
  files,
  config,
  onChangeConfig,
}) => {
  const copy = t(lang);
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path || 'src/index.ts');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const activeFile = useMemo(
    () => files.find((f) => f.path === selectedPath) ?? files[0],
    [files, selectedPath]
  );

  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedPath(activeFile.path);
    setTimeout(() => setCopiedPath(null), 1800);
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.path.split('/').pop() || 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
      {/* Left Sidebar: File Navigator & Config */}
      <aside className="flex flex-col gap-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            <FolderTree className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>{copy.builder.filesHeading}</span>
          </div>
          <div className="flex flex-col gap-1">
            {files.map((file) => {
              const isSelected = file.path === activeFile.path;
              const isUpdatedThisPhase = file.updatedInPhases.includes(phase) && phase > 1;
              return (
                <button
                  key={file.path}
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-start text-xs transition-colors ${
                    isSelected
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="font-mono truncate" dir="ltr">
                      {file.path}
                    </span>
                  </span>
                  {isUpdatedThisPhase && (
                    <span className="text-[11px] text-sky-600 dark:text-sky-400 whitespace-nowrap shrink-0 tabular-nums">
                      P{phase}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Config Form */}
        <div className="flex flex-col gap-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.builder.configHeading}
          </div>

          <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
            <span>{copy.builder.defaultModel}</span>
            <input
              type="text"
              dir="ltr"
              value={config.defaultModel}
              onChange={(e) => onChangeConfig({ ...config, defaultModel: e.target.value })}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="truncate">{copy.builder.freeLimit}</span>
              <input
                type="number"
                dir="ltr"
                min={1}
                value={config.freeDailyLimit}
                onChange={(e) =>
                  onChangeConfig({ ...config, freeDailyLimit: Math.max(1, Number(e.target.value) || 15) })
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="truncate">{copy.builder.adminId}</span>
              <input
                type="text"
                dir="ltr"
                value={config.adminId}
                onChange={(e) => onChangeConfig({ ...config, adminId: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>
          </div>

          {phase >= 3 && (
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-400">
              <span>{copy.builder.imageLimit}</span>
              <input
                type="number"
                dir="ltr"
                min={1}
                value={config.freeImageLimit}
                onChange={(e) =>
                  onChangeConfig({ ...config, freeImageLimit: Math.max(1, Number(e.target.value) || 3) })
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>
          )}

          {phase >= 4 && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={config.enableTavily}
                onChange={(e) => onChangeConfig({ ...config, enableTavily: e.target.checked })}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>{copy.builder.enableTavily}</span>
            </label>
          )}

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 pt-1">
            {copy.builder.phaseNote}
          </p>
        </div>
      </aside>

      {/* Main Code Stage */}
      <section className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <span className="font-mono" dir="ltr">
                {activeFile.path}
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                {lines.length} {lang === 'fa' ? 'خط' : 'lines'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {lang === 'fa' ? activeFile.summaryFa : activeFile.summaryEn}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{copy.builder.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copy.builder.copyFile}</span>
                </>
              )}
            </button>
            <button
              onClick={handleDownloadSingle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.builder.downloadFile}</span>
            </button>
          </div>
        </div>

        {/* Code Viewport */}
        <div
          dir="ltr"
          className="overflow-auto max-h-[680px] bg-slate-950 text-slate-100 text-[12.5px] leading-relaxed p-4 font-mono"
        >
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx} className="hover:bg-slate-900/70">
                  <td className="select-none pe-4 text-right text-slate-600 tabular-nums w-10 align-top">
                    {idx + 1}
                  </td>
                  <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
