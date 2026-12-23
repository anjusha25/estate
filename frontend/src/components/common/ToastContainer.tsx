import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';
import type { NotificationVariant } from '@/types/notification';
import { cn } from '@/utils/cn';

const VARIANT_STYLES: Record<NotificationVariant, { border: string; icon: typeof Info; iconColor: string }> = {
  success: { border: 'border-[#A7F3D0] bg-surface', icon: CheckCircle2, iconColor: 'text-success' },
  info: { border: 'border-[#BAE6FD] bg-surface', icon: Info, iconColor: 'text-info' },
  warning: { border: 'border-[#FDE68A] bg-surface', icon: AlertTriangle, iconColor: 'text-warning' },
  error: { border: 'border-[#FECACA] bg-surface', icon: AlertCircle, iconColor: 'text-destructive' },
};

function ToastItem({
  id,
  title,
  message,
  variant,
  onDismiss,
}: {
  id: string;
  title: string;
  message?: string;
  variant: NotificationVariant;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(id), 4500);
    return () => window.clearTimeout(timer);
  }, [id, onDismiss]);

  const style = VARIANT_STYLES[variant];
  const Icon = style.icon;

  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-lg border p-3.5 shadow-lg',
        style.border
      )}
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', style.iconColor)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {message && <p className="mt-0.5 text-xs text-muted-foreground">{message}</p>}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="Dismiss notification"
        className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useNotifications();

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2.5">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} {...toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
}
