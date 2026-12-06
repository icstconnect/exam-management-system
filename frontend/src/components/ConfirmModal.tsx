import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Accessible confirmation dialog replacing native browser window.confirm prompts. */
export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel
}) => {
  if (!open) return null;

  const confirmClass =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : variant === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700 text-white'
        : 'bg-blue-600 hover:bg-blue-700 text-white';

  const iconClass =
    variant === 'danger'
      ? 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-[#e5484d] border-red-200 dark:border-red-900/60'
      : variant === 'warning'
        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/60'
        : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/60';

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-[90] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-white dark:bg-[#19191b] rounded-2xl p-6 max-w-md w-full shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] border border-neutral-200 dark:border-white/[0.08] relative">
        <button
          type="button"
          onClick={onCancel}
          className="absolute right-4 top-4 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:text-[#85858b] dark:hover:text-[#ededed] hover:bg-neutral-100 dark:hover:bg-[#232325] transition-colors"
          aria-label="Close dialog"
        >
          <X size={18} strokeWidth={1.5} />
        </button>

        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center mb-4 ${iconClass}`}>
          <AlertTriangle size={20} strokeWidth={1.75} />
        </div>

        <h3 id="confirm-modal-title" className="text-lg font-semibold text-neutral-900 dark:text-[#ededed] mb-1.5">
          {title}
        </h3>
        <p className="text-[13px] text-neutral-600 dark:text-[#a1a1a6] leading-relaxed mb-6">
          {description}
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-neutral-100 dark:bg-[#232325] hover:bg-neutral-200 dark:hover:bg-[#2c2c2f] text-neutral-700 dark:text-[#ededed] border border-neutral-200 dark:border-white/[0.08] text-sm font-medium transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-60 ${confirmClass}`}
          >
            {isLoading ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
