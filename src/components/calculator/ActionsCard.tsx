'use client';

import { useEffect } from 'react';
import { AlertCircle, FileDown, Image as ImageIcon, MessageCircle, RotateCcw, Share2, Trash2 } from 'lucide-react';
import { useLanguage } from '@/components/Providers';

export interface ActionsCardProps {
  busy: 'pdf' | 'image' | null;
  exportError: string | null;
  whatsappUrl: string;
  onExportPdf: () => void;
  onExportImage: () => void;
  onResetRequest: () => void;
}

export function ActionsCard({
  busy,
  exportError,
  whatsappUrl,
  onExportPdf,
  onExportImage,
  onResetRequest,
}: ActionsCardProps) {
  const { t } = useLanguage();
  const anyBusy = busy !== null;

  return (
    <section aria-labelledby="actions-title" className="card px-4 py-4 sm:px-5">
      <h2 id="actions-title" className="text-sm font-bold text-slate-900 dark:text-white">
        {t('calc.actions.title')}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {t('calc.actions.exportHint')}
      </p>

      <div className="mt-3 grid gap-2">
        <button type="button" onClick={onExportPdf} disabled={anyBusy} className="btn-primary w-full">
          <FileDown className="h-4 w-4" aria-hidden="true" />
          {busy === 'pdf' ? t('calc.actions.exporting') : t('calc.actions.pdf')}
        </button>
        <button type="button" onClick={onExportImage} disabled={anyBusy} className="btn-secondary w-full">
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          {busy === 'image' ? t('calc.actions.exporting') : t('calc.actions.image')}
        </button>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={t('calc.actions.shareTitle')}
          className="btn w-full border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 active:bg-emerald-200 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-950/70"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {t('calc.actions.whatsapp')}
          <Share2 className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
        </a>
        <button type="button" onClick={onResetRequest} disabled={anyBusy} className="btn-danger w-full">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {t('calc.actions.reset')}
        </button>
      </div>

      {exportError ? (
        <p
          role="alert"
          className="mt-3 flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{exportError}</span>
        </p>
      ) : null}
    </section>
  );
}

export interface ResetConfirmDialogProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ResetConfirmDialog({ open, onConfirm, onCancel }: ResetConfirmDialogProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reset-dialog-title"
        aria-describedby="reset-dialog-body"
        className="w-full max-w-sm animate-fade-in rounded-2xl border border-slate-200 bg-white p-5 shadow-card-hover dark:border-slate-700 dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="reset-dialog-title" className="text-base font-bold text-slate-900 dark:text-white">
              {t('calc.actions.reset')}
            </h2>
            <p id="reset-dialog-body" className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t('calc.actions.resetConfirm')}
            </p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={onCancel} className="btn-secondary w-full">
            {t('calc.actions.resetNo')}
          </button>
          <button type="button" onClick={onConfirm} autoFocus className="btn-danger w-full">
            {t('calc.actions.resetYes')}
          </button>
        </div>
      </div>
    </div>
  );
}
