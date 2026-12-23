import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  LISTING_PURPOSES,
  MARKETPLACE_LOCATIONS,
  PROPERTY_CATEGORIES,
} from '@/constants/marketplace';
import type { ListingPurpose, PropertyCategory } from '@/types/property';
import { cn } from '@/utils/cn';

interface PropertySearchBarProps {
  keyword: string;
  location: string;
  category: PropertyCategory | 'all';
  purpose: ListingPurpose | 'all';
  onKeywordChange: (val: string) => void;
  onLocationChange: (val: string) => void;
  onCategoryChange: (val: PropertyCategory | 'all') => void;
  onPurposeChange: (val: ListingPurpose | 'all') => void;
  onSubmit?: () => void;
  submitLabel?: string;
  className?: string;
}

export function PropertySearchBar({
  keyword,
  location,
  category,
  purpose,
  onKeywordChange,
  onLocationChange,
  onCategoryChange,
  onPurposeChange,
  onSubmit,
  submitLabel = 'Search Properties',
  className,
}: PropertySearchBarProps) {
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className={cn(
        'grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-3 shadow-md md:grid-cols-12 md:items-center',
        className
      )}
    >
      <div className="relative md:col-span-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          placeholder="Keyword, address, feature, or company..."
          className="pl-9"
          aria-label="Search keyword"
        />
      </div>

      <div className="md:col-span-2">
        <Select
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          aria-label="Filter by location"
        >
          <option value="all">All Locations</option>
          {MARKETPLACE_LOCATIONS.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </Select>
      </div>

      <div className="md:col-span-2">
        <Select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value as PropertyCategory | 'all')}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>
          {PROPERTY_CATEGORIES.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.shortLabel}
            </option>
          ))}
        </Select>
      </div>

      <div className="md:col-span-2">
        <Select
          value={purpose}
          onChange={(e) => onPurposeChange(e.target.value as ListingPurpose | 'all')}
          aria-label="Filter by listing purpose"
        >
          <option value="all">Sale, Rent & Lease</option>
          {LISTING_PURPOSES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="md:col-span-2">
        <Button type="submit" className="w-full">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
