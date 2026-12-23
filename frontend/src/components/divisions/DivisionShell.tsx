import type { ReactNode } from 'react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/utils/cn';

export interface DivisionTabItem {
  id: string;
  label: string;
  count?: number;
}

interface DivisionShellProps {
  divisionNumber: string;
  title: string;
  description: string;
  scopeLabel: string;
  tabs: DivisionTabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function DivisionShell({
  divisionNumber,
  title,
  description,
  scopeLabel,
  tabs,
  activeTab,
  onTabChange,
  headerActions,
  children,
}: DivisionShellProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Division {divisionNumber}</Badge>
            <StatusBadge label={scopeLabel} tone="info" />
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>
        </div>
        {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
      </div>

      {/* Responsive Subsection Navigation Bar */}
      <div className="overflow-x-auto pb-1">
        <div
          role="tablist"
          className="inline-flex min-w-full items-center gap-1 rounded-xl border border-border bg-surface p-1.5 sm:min-w-0"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                      active ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>{children}</div>
    </div>
  );
}
