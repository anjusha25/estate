import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

interface KpiCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  trend?: string;
  trendTone?: 'positive' | 'warning' | 'neutral';
  icon?: ReactNode;
  to?: string;
  className?: string;
}

export function KpiCard({
  label,
  value,
  sublabel,
  trend,
  trendTone = 'positive',
  icon,
  to,
  className,
}: KpiCardProps) {
  const trendStyles = {
    positive: 'bg-success-soft text-success-foreground',
    warning: 'bg-warning-soft text-warning-foreground',
    neutral: 'bg-muted text-muted-foreground',
  };

  const inner = (
    <div
      className={cn(
        'flex h-full flex-col justify-between rounded-xl border border-border bg-surface p-4 shadow-xs transition-all',
        to && 'hover:border-primary/35 hover:shadow-md',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="font-display text-2xl font-bold text-foreground tabular-nums">{value}</p>
        {trend && (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
              trendStyles[trendTone]
            )}
          >
            {trend}
          </span>
        )}
      </div>

      {(sublabel || to) && (
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">{sublabel}</span>
          {to && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary" />}
        </div>
      )}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full">
        {inner}
      </Link>
    );
  }
  return inner;
}
