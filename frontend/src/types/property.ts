export type PropertyCategory =
  | 'residential'
  | 'commercial'
  | 'land'
  | 'industrial'
  | 'agricultural';

export type ListingPurpose = 'sale' | 'rent' | 'lease';

export type PropertyAvailabilityStatus =
  | 'available'
  | 'reserved'
  | 'sold'
  | 'rented'
  | 'leased'
  | 'unavailable';

export type PropertyApprovalStatus = 'approved' | 'pending' | 'rejected';

export type FurnishingStatus =
  | 'furnished'
  | 'semi_furnished'
  | 'unfurnished'
  | 'not_applicable';

export type ListingSourceType = 'company' | 'agent' | 'owner';

export interface PropertyImage {
  url: string;
  alt: string;
}

export interface PropertyCoordinates {
  lat: number;
  lng: number;
}

export interface ListingSourceInfo {
  type: ListingSourceType;
  id: string;
  name: string;
  roleLabel: string;
  email: string;
  phone: string;
  verified: boolean;
}

export interface PropertyListing {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: PropertyCategory;
  purpose: ListingPurpose;
  price: number;
  priceUnit: 'total' | 'month' | 'year';
  location: string;
  address: string;
  coordinates: PropertyCoordinates;
  area: number;
  areaUnit: 'sq ft' | 'acres';
  dimensions?: string;
  bedrooms?: number;
  bathrooms?: number;
  furnishingStatus: FurnishingStatus;
  amenities: string[];
  images: PropertyImage[];
  listedBy: ListingSourceInfo;
  companyId?: string | null;
  agentId?: string | null;
  ownerId?: string | null;
  listingDate: string;
  availabilityStatus: PropertyAvailabilityStatus;
  approvalStatus: PropertyApprovalStatus;
  featured?: boolean;
}

export interface PropertyFilterState {
  keyword: string;
  location: string;
  category: PropertyCategory | 'all';
  purpose: ListingPurpose | 'all';
  minPrice: string;
  maxPrice: string;
  minArea: string;
  bedrooms: string;
  bathrooms: string;
  availability: PropertyAvailabilityStatus | 'all';
  furnishing: FurnishingStatus | 'all';
  features: string[];
  sortBy: 'newest' | 'price_asc' | 'price_desc' | 'size_desc' | 'size_asc';
}

export const INITIAL_PROPERTY_FILTERS: PropertyFilterState = {
  keyword: '',
  location: 'all',
  category: 'all',
  purpose: 'all',
  minPrice: '',
  maxPrice: '',
  minArea: '',
  bedrooms: 'any',
  bathrooms: 'any',
  availability: 'available',
  furnishing: 'all',
  features: [],
  sortBy: 'newest',
};
