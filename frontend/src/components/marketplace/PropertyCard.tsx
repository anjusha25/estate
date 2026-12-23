import { Bath, BedDouble, Building2, Heart, MapPin, Maximize2, ShieldCheck, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PropertyStatusIndicator } from '@/components/marketplace/PropertyStatusIndicator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LISTING_PURPOSE_LABELS, PROPERTY_CATEGORY_LABELS } from '@/constants/marketplace';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toggleFavouriteProperty } from '@/store/slices/marketplaceSlice';
import type { PropertyListing } from '@/types/property';
import { cn } from '@/utils/cn';
import { formatPropertyArea, formatPropertyPrice } from '@/utils/marketplace';

interface PropertyCardProps {
  property: PropertyListing;
  viewMode?: 'grid' | 'list';
}

export function PropertyCard({ property, viewMode = 'grid' }: PropertyCardProps) {
  const dispatch = useAppDispatch();
  const { notify } = useNotifications();
  const isFavourite = useAppSelector((state) =>
    state.marketplace.favouritePropertyIds.includes(property.id)
  );

  const primaryImage = property.images[0];
  const isList = viewMode === 'list';

  const handleToggleFavourite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(toggleFavouriteProperty(property.id));
    notify(
      isFavourite ? 'Removed from Favourites' : 'Saved to Favourites',
      isFavourite
        ? `${property.title} was removed from your local favourites list.`
        : `${property.title} added to your saved properties.`,
      isFavourite ? 'info' : 'success'
    );
  };

  return (
    <article
      className={cn(
        'group overflow-hidden rounded-xl border border-border bg-surface shadow-xs transition-all hover:border-primary/30 hover:shadow-md',
        isList ? 'flex flex-col sm:flex-row' : 'flex flex-col'
      )}
    >
      {/* Image */}
      <Link
        to={ROUTE_PATHS.propertyDetails(property.id)}
        className={cn(
          'relative block shrink-0 overflow-hidden bg-muted',
          isList ? 'h-52 sm:h-auto sm:w-72 md:w-80' : 'aspect-[16/10] w-full'
        )}
      >
        {primaryImage ? (
          <img
            src={primaryImage.url}
            alt={primaryImage.alt}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-primary-soft text-primary">
            <Building2 className="h-10 w-10 opacity-40" />
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <Badge variant="default" className="bg-primary/90 text-white backdrop-blur-xs">
            {LISTING_PURPOSE_LABELS[property.purpose]}
          </Badge>
          <Badge variant="outline" className="bg-surface/90 text-foreground backdrop-blur-xs">
            {PROPERTY_CATEGORY_LABELS[property.category]}
          </Badge>
        </div>

        <button
          type="button"
          onClick={handleToggleFavourite}
          aria-label={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
          className={cn(
            'absolute top-3 right-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border bg-surface/90 shadow-xs backdrop-blur-xs transition-colors',
            isFavourite
              ? 'border-destructive/30 text-destructive'
              : 'border-border text-muted-foreground hover:text-destructive'
          )}
        >
          <Heart className={cn('h-4 w-4', isFavourite && 'fill-current')} />
        </button>

        <div className="absolute bottom-3 left-3">
          <PropertyStatusIndicator status={property.availabilityStatus} className="bg-surface/95" />
        </div>
      </Link>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display text-lg font-bold text-primary tabular-nums">
              {formatPropertyPrice(property)}
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground tabular-nums">
              <Maximize2 className="h-3.5 w-3.5" />
              {formatPropertyArea(property)}
            </span>
          </div>

          <Link
            to={ROUTE_PATHS.propertyDetails(property.id)}
            className="mt-1.5 block font-display text-base font-semibold text-foreground transition-colors hover:text-primary"
          >
            {property.title}
          </Link>

          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-secondary" />
            <span>{property.location}</span>
          </p>

          {isList && (
            <p className="mt-2.5 line-clamp-2 text-sm text-muted-foreground">
              {property.description}
            </p>
          )}

          {/* Category-relevant specs only */}
          {(typeof property.bedrooms === 'number' || typeof property.bathrooms === 'number') && (
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-foreground">
              {typeof property.bedrooms === 'number' && (
                <span className="inline-flex items-center gap-1.5">
                  <BedDouble className="h-4 w-4 text-muted-foreground" />
                  {property.bedrooms} {property.bedrooms === 1 ? 'Bed' : 'Beds'}
                </span>
              )}
              {typeof property.bathrooms === 'number' && (
                <span className="inline-flex items-center gap-1.5">
                  <Bath className="h-4 w-4 text-muted-foreground" />
                  {property.bathrooms} {property.bathrooms === 1 ? 'Bath' : 'Baths'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Listing Source & CTA */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {property.listedBy.type === 'company' ? (
              <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />
            ) : (
              <User className="h-3.5 w-3.5 shrink-0 text-secondary" />
            )}
            <span className="truncate font-medium text-foreground">{property.listedBy.name}</span>
            {property.listedBy.verified && (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-label="Verified source" />
            )}
          </div>

          <Button asChild variant="subtle" size="sm">
            <Link to={ROUTE_PATHS.propertyDetails(property.id)}>View Details</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
