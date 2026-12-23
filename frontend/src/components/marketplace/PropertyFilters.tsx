import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { PriceRangeFilter } from '@/components/marketplace/PriceRangeFilter';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  AVAILABILITY_STATUS_META,
  FURNISHING_LABELS,
  LISTING_PURPOSES,
  MARKETPLACE_LOCATIONS,
  PROPERTY_CATEGORIES,
  PROPERTY_FEATURE_OPTIONS,
} from '@/constants/marketplace';
import type {
  FurnishingStatus,
  ListingPurpose,
  PropertyAvailabilityStatus,
  PropertyCategory,
  PropertyFilterState,
} from '@/types/property';

interface PropertyFiltersProps {
  filters: PropertyFilterState;
  onChange: (next: PropertyFilterState) => void;
  onClear: () => void;
  activeFilterCount: number;
}

export function PropertyFilters({
  filters,
  onChange,
  onClear,
  activeFilterCount,
}: PropertyFiltersProps) {
  const update = <K extends keyof PropertyFilterState>(key: K, value: PropertyFilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const toggleFeature = (feature: string) => {
    const exists = filters.features.includes(feature);
    const next = exists
      ? filters.features.filter((f) => f !== feature)
      : [...filters.features, feature];
    update('features', next);
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          <h2 className="font-display text-sm font-semibold text-foreground">Filter Listings</h2>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={onClear} className="h-7 px-2 text-xs">
          <RotateCcw className="h-3.5 w-3.5" />
          Clear All
        </Button>
      </div>

      <Separator className="my-4" />

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Location
          </Label>
          <Select value={filters.location} onChange={(e) => update('location', e.target.value)}>
            <option value="all">All Locations</option>
            {MARKETPLACE_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Property Category
          </Label>
          <Select
            value={filters.category}
            onChange={(e) => update('category', e.target.value as PropertyCategory | 'all')}
          >
            <option value="all">All Categories</option>
            {PROPERTY_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Listing Purpose
          </Label>
          <Select
            value={filters.purpose}
            onChange={(e) => update('purpose', e.target.value as ListingPurpose | 'all')}
          >
            <option value="all">All Purposes</option>
            {LISTING_PURPOSES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </div>

        <PriceRangeFilter
          minPrice={filters.minPrice}
          maxPrice={filters.maxPrice}
          onMinPriceChange={(v) => update('minPrice', v)}
          onMaxPriceChange={(v) => update('maxPrice', v)}
        />

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Minimum Size (sq ft)
          </Label>
          <Input
            type="number"
            min={0}
            placeholder="e.g. 1500"
            value={filters.minArea}
            onChange={(e) => update('minArea', e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Bedrooms
            </Label>
            <Select value={filters.bedrooms} onChange={(e) => update('bedrooms', e.target.value)}>
              <option value="any">Any</option>
              <option value="1">1+</option>
              <option value="2">2+</option>
              <option value="3">3+</option>
              <option value="4">4+</option>
              <option value="5">5+</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Bathrooms
            </Label>
            <Select value={filters.bathrooms} onChange={(e) => update('bathrooms', e.target.value)}>
              <option value="any">Any</option>
              <option value="1">1+</option>
              <option value="2">2+</option>
              <option value="3">3+</option>
              <option value="4">4+</option>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Availability Status
          </Label>
          <Select
            value={filters.availability}
            onChange={(e) =>
              update('availability', e.target.value as PropertyAvailabilityStatus | 'all')
            }
          >
            <option value="all">All Public Statuses</option>
            {(Object.keys(AVAILABILITY_STATUS_META) as PropertyAvailabilityStatus[]).map((st) => (
              <option key={st} value={st}>
                {AVAILABILITY_STATUS_META[st].label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Furnishing Status
          </Label>
          <Select
            value={filters.furnishing}
            onChange={(e) => update('furnishing', e.target.value as FurnishingStatus | 'all')}
          >
            <option value="all">Any Furnishing</option>
            {(Object.keys(FURNISHING_LABELS) as FurnishingStatus[]).map((f) => (
              <option key={f} value={f}>
                {FURNISHING_LABELS[f]}
              </option>
            ))}
          </Select>
        </div>

        <Separator />

        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Property Features
          </Label>
          <div className="grid grid-cols-1 gap-2">
            {PROPERTY_FEATURE_OPTIONS.map((feature) => (
              <Checkbox
                key={feature}
                label={feature}
                checked={filters.features.includes(feature)}
                onChange={() => toggleFeature(feature)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
