import {AlertTriangle, CheckCircle2, X} from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  details?: {label: string; value: string}[];
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  details,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  const isDanger = tone === 'danger';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#18221B]/55 p-4 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE2D7] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E6DC] px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isDanger ? 'bg-red-50 text-red-700' : 'bg-[#EEF6F0] text-[#1F5E3B]'
              }`}
            >
              {isDanger ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <h2
              id="confirm-dialog-title"
              className="font-display text-lg font-bold text-[#18221B]"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5B685E] transition-colors hover:bg-[#F1F3EE] hover:text-[#18221B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p id="confirm-dialog-desc" className="text-sm leading-relaxed text-[#5B685E]">
            {description}
          </p>

          {details && details.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#E2E6DC] bg-[#F8F9F6] p-3.5 text-xs">
              {details.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <span className="text-[#5B685E]">{row.label}</span>
                  <span className="font-mono font-semibold text-[#18221B] tabular-nums">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E6DC] bg-[#F8F9F6] px-6 py-4">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold text-[#5B685E] transition-colors hover:bg-[#EFF2EC] hover:text-[#18221B]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[42px] rounded-xl px-5 py-2 text-xs font-semibold text-white transition-colors ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#1F5E3B] hover:bg-[#17472C]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
