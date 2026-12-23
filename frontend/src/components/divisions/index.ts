/**
 * Division-Specific Components Registry
 *
 * Each of the 11 business divisions maintains its own isolated component directory
 * separate from reusable shared UI components in `src/components/ui` and `src/components/common`.
 *
 * Division subdirectories prepared for future phases:
 * - companies/
 * - employees/
 * - properties/
 * - customers/
 * - agents/
 * - transactions/
 * - rentals/
 * - construction/
 * - finance/
 * - marketing/
 * - operations/
 */
export const DIVISION_COMPONENT_MODULES = [
  'companies',
  'properties',
  'customers',
  'rentals',
  'finance',
  'marketing',
  'operations',
] as const;
