import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { MonthlyMetricPoint } from '@/mock/mockDashboardData';

interface MonthlyActivityChartCardProps {
  title?: string;
  description?: string;
  data: MonthlyMetricPoint[];
  defaultMetric?: 'deals' | 'leads' | 'rentals';
}

export function MonthlyActivityChartCard({
  title = 'Monthly Activity',
  description = 'Sales, leads, and rental volume by month',
  data,
  defaultMetric = 'deals',
}: MonthlyActivityChartCardProps) {
  const [metric, setMetric] = useState<'deals' | 'leads' | 'rentals'>(defaultMetric);

  const metricConfig = {
    deals: { label: 'Sales / Deals', color: '#0F2942' },
    leads: { label: 'Leads', color: '#0284C7' },
    rentals: { label: 'Rentals', color: '#059669' },
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="inline-flex rounded-md border border-border bg-background p-0.5 text-xs">
          {(['deals', 'leads', 'rentals'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`cursor-pointer rounded px-2 py-1 font-medium capitalize transition-colors ${
                metric === m
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '0.5rem',
                  borderColor: '#E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey={metric}
                name={metricConfig[metric].label}
                fill={metricConfig[metric].color}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
