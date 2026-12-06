import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export type AlertVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: AlertVariant;
  title?: string;
  message: string;
  durationMs?: number;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<AlertVariant, {
  container: string;
  iconColor: string;
  Icon: React.FC<{ size?: number; strokeWidth?: number; className?: string }>;
}> = {
  success: {
    container: 'bg-white dark:bg-[#19191b] border-emerald-500/30 text-neutral-900 dark:text-[#ededed]',
    iconColor: 'text-emerald-600 dark:text-[#4cc38a]',
    Icon: CheckCircle2
  },
  error: {
    container: 'bg-white dark:bg-[#19191b] border-red-500/30 text-neutral-900 dark:text-[#ededed]',
    iconColor: 'text-red-600 dark:text-[#e5484d]',
    Icon: XCircle
  },
  warning: {
    container: 'bg-white dark:bg-[#19191b] border-amber-500/30 text-neutral-900 dark:text-[#ededed]',
    iconColor: 'text-amber-600 dark:text-amber-400',
    Icon: AlertTriangle
  },
  info: {
    container: 'bg-white dark:bg-[#19191b] border-blue-500/30 text-neutral-900 dark:text-[#ededed]',
    iconColor: 'text-blue-600 dark:text-blue-400',
    Icon: Info
  }
};

const INLINE_STYLES: Record<AlertVariant, string> = {
  success: 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200',
  error: 'bg-red-50/90 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200',
  warning: 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200',
  info: 'bg-blue-50/90 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200'
};

/** Reusable inline banner alert for forms, warnings, and contextual messages. */
export const InlineAlert: React.FC<{
  variant?: AlertVariant;
  title?: string;
  message: string;
  onClose?: () => void;
  className?: string;
}> = ({ variant = 'info', title, message, onClose, className = '' }) => {
  const { Icon, iconColor } = VARIANT_STYLES[variant];
  return (
    <div
      role={variant === 'error' || variant === 'warning' ? 'alert' : 'status'}
      className={`flex items-start gap-3 px-4 py-3 rounded-xl border text-sm leading-5 ${INLINE_STYLES[variant]} ${className}`}
    >
      <Icon size={18} strokeWidth={1.75} className={`shrink-0 mt-0.5 ${iconColor}`} />
      <div className="flex-1 min-w-0">
        {title && <p className="font-medium text-sm mb-0.5">{title}</p>}
        <p className="text-[13px] leading-5 opacity-95">{message}</p>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md opacity-70 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          aria-label="Dismiss message"
        >
          <X size={15} strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const duration = toast.durationMs ?? (toast.variant === 'error' ? 6000 : 4500);
    setToasts(prev => [...prev.slice(-4), { ...toast, id }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, duration);
    }
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-20 right-4 sm:right-6 z-[100] flex flex-col gap-2.5 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map(toast => {
          const { container, iconColor, Icon } = VARIANT_STYLES[toast.variant];
          return (
            <div
              key={toast.id}
              role={toast.variant === 'error' || toast.variant === 'warning' ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-[opacity,transform] duration-200 ${container}`}
            >
              <Icon size={18} strokeWidth={1.75} className={`shrink-0 mt-0.5 ${iconColor}`} />
              <div className="flex-1 min-w-0">
                {toast.title && (
                  <p className="text-[13px] font-medium text-neutral-900 dark:text-[#ededed] leading-4 mb-1">
                    {toast.title}
                  </p>
                )}
                <p className="text-[13px] text-neutral-600 dark:text-[#a1a1a6] leading-snug break-words">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:text-[#85858b] dark:hover:text-[#ededed] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                aria-label="Close notification"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
