export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}
