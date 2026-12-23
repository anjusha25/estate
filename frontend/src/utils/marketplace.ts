import type { PublicAgent, PublicCompany } from '@/types/marketplace';
import type { PropertyFilterState, PropertyListing } from '@/types/property';
import { formatCurrency } from '@/utils/format';

/**
 * Marketplace Business Rule 3 & 4:
 * Only approved listings may appear publicly. Pending or rejected listings are strictly excluded.
 */
export function getPublicApprovedProperties(listings: PropertyListing[]): PropertyListing[] {
  return listings.filter((item) => item.approvalStatus === 'approved');
}

export function getActiveMarketplaceProperties(listings: PropertyListing[]): PropertyListing[] {
  return getPublicApprovedProperties(listings).filter(
    (item) => item.availabilityStatus === 'available' || item.availabilityStatus === 'reserved'
  );
}

export function getPublicApprovedCompanies(companies: PublicCompany[] = []): PublicCompany[] {
  return companies.filter((c) => c.isPublicApproved);
}

export function getPublicApprovedAgents(agents: PublicAgent[] = []): PublicAgent[] {
  return agents.filter((a) => a.isPublicApproved);
}

export function formatPropertyPrice(property: Pick<PropertyListing, 'price' | 'priceUnit'>): string {
  const base = formatCurrency(property.price);
  if (property.priceUnit === 'month') return `${base} / mo`;
  if (property.priceUnit === 'year') return `${base} / yr`;
  return base;
}

export function formatPropertyArea(property: Pick<PropertyListing, 'area' | 'areaUnit'>): string {
  return `${property.area.toLocaleString('en-IN')} ${property.areaUnit}`;
}

export function filterAndSortProperties(
  allListings: PropertyListing[],
  filters: PropertyFilterState
): PropertyListing[] {
  const approved = getPublicApprovedProperties(allListings);

  const filtered = approved.filter((item) => {
    if (filters.keyword.trim()) {
      const q = filters.keyword.trim().toLowerCase();
      const haystack = [
        item.title,
        item.description,
        item.location,
        item.address,
        item.listedBy.name,
        item.category,
        ...item.amenities,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filters.location !== 'all' && item.location !== filters.location) {
      return false;
    }

    if (filters.category !== 'all' && item.category !== filters.category) {
      return false;
    }

    if (filters.purpose !== 'all' && item.purpose !== filters.purpose) {
      return false;
    }

    if (filters.minPrice !== '') {
      const min = Number(filters.minPrice);
      if (!Number.isNaN(min) && item.price < min) return false;
    }

    if (filters.maxPrice !== '') {
      const max = Number(filters.maxPrice);
      if (!Number.isNaN(max) && item.price > max) return false;
    }

    if (filters.minArea !== '') {
      const minArea = Number(filters.minArea);
      const comparableSqFt = item.areaUnit === 'acres' ? item.area * 43560 : item.area;
      if (!Number.isNaN(minArea) && comparableSqFt < minArea) return false;
    }

    if (filters.bedrooms !== 'any') {
      const reqBeds = Number(filters.bedrooms);
      if (typeof item.bedrooms !== 'number' || item.bedrooms < reqBeds) return false;
    }

    if (filters.bathrooms !== 'any') {
      const reqBaths = Number(filters.bathrooms);
      if (typeof item.bathrooms !== 'number' || item.bathrooms < reqBaths) return false;
    }

    if (filters.availability !== 'all' && item.availabilityStatus !== filters.availability) {
      return false;
    }

    if (filters.furnishing !== 'all' && item.furnishingStatus !== filters.furnishing) {
      return false;
    }

    if (filters.features.length > 0) {
      const hasAll = filters.features.every((feat) => item.amenities.includes(feat));
      if (!hasAll) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filters.sortBy) {
      case 'price_asc':
        return a.price - b.price;
      case 'price_desc':
        return b.price - a.price;
      case 'size_desc': {
        const areaA = a.areaUnit === 'acres' ? a.area * 43560 : a.area;
        const areaB = b.areaUnit === 'acres' ? b.area * 43560 : b.area;
        return areaB - areaA;
      }
      case 'size_asc': {
        const areaA = a.areaUnit === 'acres' ? a.area * 43560 : a.area;
        const areaB = b.areaUnit === 'acres' ? b.area * 43560 : b.area;
        return areaA - areaB;
      }
      case 'newest':
      default:
        return new Date(b.listingDate).getTime() - new Date(a.listingDate).getTime();
    }
  });

  return sorted;
}

export function getSimilarProperties(
  target: PropertyListing,
  allListings: PropertyListing[],
  limit = 3
): PropertyListing[] {
  return getActiveMarketplaceProperties(allListings)
    .filter((item) => item.id !== target.id)
    .sort((a, b) => {
      const scoreA =
        (a.category === target.category ? 3 : 0) +
        (a.purpose === target.purpose ? 2 : 0) +
        (a.location === target.location ? 1 : 0);
      const scoreB =
        (b.category === target.category ? 3 : 0) +
        (b.purpose === target.purpose ? 2 : 0) +
        (b.location === target.location ? 1 : 0);
      return scoreB - scoreA;
    })
    .slice(0, limit);
}
