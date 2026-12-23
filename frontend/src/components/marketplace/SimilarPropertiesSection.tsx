import { PropertyCard } from '@/components/marketplace/PropertyCard';
import type { PropertyListing } from '@/types/property';

interface SimilarPropertiesSectionProps {
  properties: PropertyListing[];
  title?: string;
}

export function SimilarPropertiesSection({
  properties,
  title = 'Similar Properties',
}: SimilarPropertiesSectionProps) {
  if (properties.length === 0) return null;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-bold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Approved listings matching category, purpose, or location.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {properties.map((property) => (
          <PropertyCard key={property.id} property={property} />
        ))}
      </div>
    </section>
  );
}
