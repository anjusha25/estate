import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface PriceRangeFilterProps {
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
}

export function PriceRangeFilter({
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
}: PriceRangeFilterProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Price Range (INR)
      </Label>
      <div className="grid grid-cols-2 gap-2">
        <Input
          type="number"
          min={0}
          placeholder="Min $"
          value={minPrice}
          onChange={(e) => onMinPriceChange(e.target.value)}
          aria-label="Minimum price"
        />
        <Input
          type="number"
          min={0}
          placeholder="Max $"
          value={maxPrice}
          onChange={(e) => onMaxPriceChange(e.target.value)}
          aria-label="Maximum price"
        />
      </div>
    </div>
  );
}
