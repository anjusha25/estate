import { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { ActivityRow } from '@/mock/mockDashboardData';
import { formatDate } from '@/utils/format';

interface RecentActivityTableProps {
  title?: string;
  description?: string;
  rows: ActivityRow[];
}

export function RecentActivityTable({
  title = 'Recent Activities',
  description = 'Latest updates scoped to your workspace',
  rows,
}: RecentActivityTableProps) {
  const [query, setQuery] = useState('');

  const filtered = rows.filter((row) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      row.title.toLowerCase().includes(q) ||
      row.category.toLowerCase().includes(q) ||
      row.actor.toLowerCase().includes(q) ||
      row.status.toLowerCase().includes(q)
    );
  });

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter activities..."
            className="h-8 pl-8 text-xs"
            aria-label="Filter recent activities"
          />
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="py-2.5 pr-4">Activity</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4">Actor</th>
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-2">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-muted-foreground">
                    No activities match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/40">
                    <td className="py-3 pr-4 font-medium text-foreground">{row.title}</td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground">{row.category}</td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground">{row.actor}</td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground tabular-nums">
                      {formatDate(row.date)}
                    </td>
                    <td className="py-3 pr-2">
                      <StatusBadge label={row.status} tone={row.tone} />
                    </td>
                    <td className="py-3 text-right">
                      {row.path ? (
                        <Link
                          to={row.path}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          Open <ArrowRight className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
