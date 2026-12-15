import React, { useState } from 'react';
import { Code2, Eye, X } from 'lucide-react';
import { SimApp } from '../types/studio';

interface WebAppModalProps {
  app: SimApp | null;
  onClose: () => void;
  closeLabel: string;
}

export const WebAppModal: React.FC<WebAppModalProps> = ({ app, onClose, closeLabel }) => {
  const [showSource, setShowSource] = useState(false);

  if (!app) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{app.title}</h3>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400" dir="ltr">
              /app/{app.id}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowSource((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {showSource ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
              <span>{showSource ? 'Preview' : 'HTML'}</span>
            </button>
            <button
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
              <span>{closeLabel}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-[460px] bg-slate-50 dark:bg-slate-950 overflow-auto">
          {showSource ? (
            <pre
              dir="ltr"
              className="p-4 text-xs font-mono text-slate-100 bg-slate-950 overflow-auto h-full whitespace-pre-wrap"
            >
              {app.html}
            </pre>
          ) : (
            <iframe
              title={app.title}
              srcDoc={app.html}
              sandbox="allow-scripts"
              className="w-full h-[500px] border-0 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
};
