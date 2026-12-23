import type { UserCategory } from './user';

export type DivisionId =
  | 'companies'
  | 'properties'
  | 'customers'
  | 'rentals'
  | 'finance'
  | 'marketing'
  | 'operations';

export interface DivisionSubsection {
  id: string;
  label: string;
}

export interface DivisionMeta {
  id: DivisionId;
  order: number;
  name: string;
  shortName: string;
  slug: string;
  path: string;
  description: string;
  iconName:
    | 'Building2'
    | 'Users'
    | 'Home'
    | 'UserCheck'
    | 'Briefcase'
    | 'FileSpreadsheet'
    | 'KeyRound'
    | 'HardHat'
    | 'Landmark'
    | 'Megaphone'
    | 'Settings2';
  allowedCategories: UserCategory[];
  subsections: DivisionSubsection[];
  apiEndpoint: string;
}
