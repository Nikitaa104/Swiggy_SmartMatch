import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';

export const NotificationToast: React.FC = () => {
  const { toasts, dismissToast } = useSmartMatch();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 shrink-0 text-[#48C479]" />,
          warning: <AlertTriangle className="h-4 w-4 shrink-0 text-[#FC8019]" />,
          error: <XCircle className="h-4 w-4 shrink-0 text-[#E43B4B]" />,
          info: <Info className="h-4 w-4 shrink-0 text-[#FC8019]" />,
        };
        return (
          <div
            key={toast.id}
            className="animate-toast-in pointer-events-auto flex items-start justify-between gap-3 rounded-xl border border-[#E9E9EB] bg-[#282C3F] px-4 py-3 text-white shadow-lg"
          >
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5">{iconMap[toast.tone]}</div>
              <div>
                <p className="text-sm font-semibold leading-snug">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-white/75">{toast.description}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
