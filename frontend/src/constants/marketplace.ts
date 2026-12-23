import type { StatusTone } from '@/types/common';
import type {
  FurnishingStatus,
  ListingPurpose,
  PropertyAvailabilityStatus,
  PropertyCategory,
} from '@/types/property';

export interface PropertyCategoryOption {
  value: PropertyCategory;
  label: string;
  shortLabel: string;
  description: string;
  supportsRooms: boolean;
}

export const PROPERTY_CATEGORIES: PropertyCategoryOption[] = [
  {
    value: 'residential',
    label: 'Residential Properties',
    shortLabel: 'Residential',
    description: 'Apartments, villas, townhomes, and family residences',
    supportsRooms: true,
  },
  {
    value: 'commercial',
    label: 'Commercial Properties',
    shortLabel: 'Commercial',
    description: 'Office towers, retail storefronts, and mixed-use assets',
    supportsRooms: false,
  },
  {
    value: 'land',
    label: 'Land & Plots',
    shortLabel: 'Land & Plots',
    description: 'Development parcels, residential plots, and corner lots',
    supportsRooms: false,
  },
  {
    value: 'industrial',
    label: 'Industrial Properties',
    shortLabel: 'Industrial',
    description: 'Logistics warehouses, manufacturing hubs, and cold storage',
    supportsRooms: false,
  },
  {
    value: 'agricultural',
    label: 'Agricultural Properties',
    shortLabel: 'Agricultural',
    description: 'Farmland, orchards, irrigated estates, and rural acreage',
    supportsRooms: false,
  },
];

export const PROPERTY_CATEGORY_LABELS: Record<PropertyCategory, string> = {
  residential: 'Residential',
  commercial: 'Commercial',
  land: 'Land & Plots',
  industrial: 'Industrial',
  agricultural: 'Agricultural',
};

export const LISTING_PURPOSES: { value: ListingPurpose; label: string }[] = [
  { value: 'sale', label: 'For Sale' },
  { value: 'rent', label: 'For Rent' },
  { value: 'lease', label: 'For Lease' },
];

export const LISTING_PURPOSE_LABELS: Record<ListingPurpose, string> = {
  sale: 'For Sale',
  rent: 'For Rent',
  lease: 'For Lease',
};

export const FURNISHING_LABELS: Record<FurnishingStatus, string> = {
  furnished: 'Furnished',
  semi_furnished: 'Semi-Furnished',
  unfurnished: 'Unfurnished',
  not_applicable: 'Not Applicable',
};

export const AVAILABILITY_STATUS_META: Record<
  PropertyAvailabilityStatus,
  { label: string; tone: StatusTone }
> = {
  available: { label: 'Available', tone: 'success' },
  reserved: { label: 'Reserved', tone: 'warning' },
  sold: { label: 'Sold', tone: 'neutral' },
  rented: { label: 'Rented', tone: 'neutral' },
  leased: { label: 'Leased', tone: 'info' },
  unavailable: { label: 'Unavailable', tone: 'danger' },
};

export const PROPERTY_FEATURE_OPTIONS: string[] = [
  'Parking',
  '24/7 Security',
  'Swimming Pool',
  'Smart Home',
  'Elevator Access',
  'Loading Dock',
  'Solar Ready',
  'Water Supply',
  'Road Frontage',
  'Conference Suite',
];

export const MARKETPLACE_LOCATIONS: string[] = [
  'Thiruvananthapuram, Kerala',
  'Ernakulam (Kochi), Kerala',
  'Kozhikode, Kerala',
  'Bengaluru Urban, Karnataka',
  'Chennai, Tamil Nadu',
  'Mumbai Suburban, Maharashtra',
  'Pune, Maharashtra',
  'Hyderabad, Telangana',
  'New Delhi, Delhi',
];
