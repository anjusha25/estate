import { Badge } from '@/components/ui/badge';
import type { StatusTone } from '@/types/common';
import { cn } from '@/utils/cn';

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  showDot?: boolean;
  className?: string;
}

const TONE_MAP = {
  success: { variant: 'success' as const, dot: 'bg-success' },
  warning: { variant: 'warning' as const, dot: 'bg-warning' },
  danger: { variant: 'destructive' as const, dot: 'bg-destructive' },
  info: { variant: 'info' as const, dot: 'bg-info' },
  neutral: { variant: 'muted' as const, dot: 'bg-slate-400' },
};

export function StatusBadge({ label, tone = 'neutral', showDot = true, className }: StatusBadgeProps) {
  const cfg = TONE_MAP[tone];
  return (
    <Badge variant={cfg.variant} className={cn('gap-1.5', className)}>
      {showDot && <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />}
      {label}
    </Badge>
  );
}
