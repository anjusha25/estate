import { Building2, Factory, Home, LandPlot, Tractor } from 'lucide-react';
import { PROPERTY_CATEGORIES } from '@/constants/marketplace';
import type { PropertyCategory } from '@/types/property';
import { cn } from '@/utils/cn';

const CATEGORY_ICONS: Record<PropertyCategory, typeof Home> = {
  residential: Home,
  commercial: Building2,
  land: LandPlot,
  industrial: Factory,
  agricultural: Tractor,
};

interface PropertyCategorySelectorProps {
  value: PropertyCategory | 'all';
  onChange: (category: PropertyCategory | 'all') => void;
  includeAll?: boolean;
  variant?: 'pills' | 'cards';
  counts?: Partial<Record<PropertyCategory, number>>;
}

export function PropertyCategorySelector({
  value,
  onChange,
  includeAll = true,
  variant = 'pills',
  counts,
}: PropertyCategorySelectorProps) {
  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {PROPERTY_CATEGORIES.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.value];
          const active = value === cat.value;
          const count = counts?.[cat.value];
          return (
            <button
              key={cat.value}
              type="button"
              onClick={() => onChange(cat.value)}
              className={cn(
                'flex cursor-pointer flex-col items-start rounded-xl border p-5 text-left transition-all',
                active
                  ? 'border-primary bg-primary-soft/60 shadow-sm'
                  : 'border-border bg-surface hover:border-primary/40 hover:shadow-sm'
              )}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-3.5 font-display text-sm font-semibold text-foreground">
                {cat.label}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">{cat.description}</p>
              {typeof count === 'number' && (
                <span className="mt-3 text-xs font-semibold text-secondary tabular-nums">
                  {count} {count === 1 ? 'listing' : 'listings'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {includeAll && (
        <button
          type="button"
          onClick={() => onChange('all')}
          className={cn(
            'cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
            value === 'all'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-surface text-foreground hover:bg-muted'
          )}
        >
          All Categories
        </button>
      )}
      {PROPERTY_CATEGORIES.map((cat) => {
        const Icon = CATEGORY_ICONS[cat.value];
        const active = value === cat.value;
        return (
          <button
            key={cat.value}
            type="button"
            onClick={() => onChange(cat.value)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-foreground hover:bg-muted'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {cat.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
