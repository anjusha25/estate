import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface QuickActionItem {
  id: string;
  label: string;
  description: string;
  to: string;
  icon?: ReactNode;
}

interface QuickActionsPanelProps {
  title?: string;
  description?: string;
  actions: QuickActionItem[];
}

export function QuickActionsPanel({
  title = 'Quick Actions',
  description = 'Authorized shortcuts for your role',
  actions,
}: QuickActionsPanelProps) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {actions.map((action) => (
          <Link
            key={action.id}
            to={action.to}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3 transition-all hover:border-primary/40 hover:bg-primary-soft/30"
          >
            <div className="flex min-w-0 items-center gap-3">
              {action.icon && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                  {action.icon}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{action.label}</p>
                <p className="truncate text-xs text-muted-foreground">{action.description}</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
