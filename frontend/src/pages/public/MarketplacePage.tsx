import { useCallback, useEffect, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { formatCurrency } from '@/utils/format';

interface PublicListing {
  id: number;
  reference_number: string;
  title: string;
  description: string;
  category_name: string;
  category_group: string;
  listing_purpose: 'sale' | 'rent' | 'lease';
  price: string;
  location: string;
  city: string;
  district: string;
  state: string;
  built_up_area: string | null;
  land_area: string | null;
  area_unit: string;
  bedrooms: number | null;
  bathrooms: number | null;
  agent_name: string;
  images: Array<{ id: number; image: string; caption: string; is_primary: boolean }>;
}

/**
 * Public Available Properties page — connected live to PostgreSQL-backed Django APIs.
 * Displays ONLY verified, approved, actively published properties.
 * Never exposes internal documents, verification notes, rejection reasons, or approval comments.
 */
export function MarketplacePage() {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<PublicListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [keyword, setKeyword] = useState(searchParams.get('keyword') ?? '');
  const [city, setCity] = useState(searchParams.get('location') === 'all' ? '' : searchParams.get('location') ?? '');
  const [purpose, setPurpose] = useState(searchParams.get('purpose') ?? 'all');

  const fetchPublicListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = { page_size: 50 };
      if (keyword.trim()) params.search = keyword.trim();
      if (city.trim()) params.city = city.trim();
      if (purpose !== 'all') params.listing_purpose = purpose;

      const res = await platformApi.marketplace.listPublicProperties(params);
      const rows: PublicListing[] = Array.isArray(res) ? res : res?.results ?? [];
      setItems(rows);
    } catch (err) {
      setError((err as ApiError)?.message || 'Unable to load available properties.');
    } finally {
      setLoading(false);
    }
  }, [keyword, city, purpose]);

  useEffect(() => {
    void fetchPublicListings();
  }, [fetchPublicListings]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          { label: 'Home', path: ROUTE_PATHS.HOME },
          { label: 'Available Properties' },
        ]}
      />

      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-foreground">
          Available Properties
        </h1>
        <p className="text-sm text-muted-foreground">
          Verified, approved, and actively published listings powered live by the Keystone database.
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Search by title, locality, or reference..."
            className="pl-9"
          />
        </div>
        <Input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City (e.g. Ernakulam)"
        />
        <Select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
          <option value="all">All Purposes</option>
          <option value="sale">For Sale</option>
          <option value="rent">For Rent</option>
          <option value="lease">For Lease</option>
        </Select>
      </div>

      {loading ? (
        <LoadingIndicator label="Loading verified available properties..." />
      ) : error ? (
        <ErrorState
          title="Unable to Load Properties"
          description={error}
          action={<Button onClick={() => void fetchPublicListings()}>Retry</Button>}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No available properties match your search"
          description="Only verified, approved, and actively published listings appear here. Check back soon or adjust your filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((prop) => {
            const coverImg = prop.images?.find((i) => i.is_primary)?.image ?? prop.images?.[0]?.image;
            return (
              <Card key={prop.id} className="overflow-hidden transition-shadow hover:shadow-md">
                {coverImg ? (
                  <img
                    src={coverImg}
                    alt={prop.title}
                    className="h-48 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-48 w-full items-center justify-center bg-muted text-xs text-muted-foreground">
                    Verified Property Photo Pending
                  </div>
                )}
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{prop.category_name}</Badge>
                    <Badge variant="muted" className="capitalize">
                      {prop.listing_purpose}
                    </Badge>
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-semibold text-foreground line-clamp-1">
                      {prop.title}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      {prop.city || prop.location}
                      {prop.state ? `, ${prop.state}` : ''}
                    </p>
                  </div>
                  <p className="font-display text-xl font-bold text-primary tabular-nums">
                    {formatCurrency(prop.price)}
                  </p>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                    <span>
                      {prop.bedrooms ? `${prop.bedrooms} Bed • ` : ''}
                      {prop.built_up_area || prop.land_area
                        ? `${prop.built_up_area || prop.land_area} ${prop.area_unit}`
                        : prop.reference_number}
                    </span>
                    <Button asChild size="sm" variant="subtle">
                      <Link to={ROUTE_PATHS.propertyDetails(String(prop.id))}>View Details</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
