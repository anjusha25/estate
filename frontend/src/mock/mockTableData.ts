import type { StatusTone } from '@/types/common';

export interface SampleFoundationRow {
  id: string;
  code: string;
  division: string;
  moduleOwner: string;
  status: string;
  tone: StatusTone;
  updatedAt: string;
}

export const MOCK_TABLE_ROWS: SampleFoundationRow[] = [
  { id: '1', code: 'DIV-01', division: 'Companies & Organization', moduleOwner: 'Platform Admin', status: 'Scaffolded', tone: 'success', updatedAt: '2026-12-22' },
  { id: '2', code: 'DIV-02', division: 'Human Resources & Employees', moduleOwner: 'Company Admin', status: 'Scaffolded', tone: 'success', updatedAt: '2026-12-22' },
  { id: '3', code: 'DIV-03', division: 'Properties & Inventory', moduleOwner: 'Multi-Role', status: 'Scaffolded', tone: 'info', updatedAt: '2026-12-22' },
  { id: '4', code: 'DIV-04', division: 'Customers & CRM', moduleOwner: 'Sales & Agents', status: 'Scaffolded', tone: 'info', updatedAt: '2026-12-22' },
  { id: '5', code: 'DIV-05', division: 'Independent Agents & Brokers', moduleOwner: 'Brokerage Ops', status: 'Pending Phase 2', tone: 'warning', updatedAt: '2026-12-22' },
  { id: '6', code: 'DIV-06', division: 'Sales & Transactions', moduleOwner: 'Deal Desk', status: 'Pending Phase 2', tone: 'warning', updatedAt: '2026-12-22' },
  { id: '7', code: 'DIV-07', division: 'Rentals & Leasing', moduleOwner: 'Leasing Team', status: 'Pending Phase 2', tone: 'neutral', updatedAt: '2026-12-22' },
  { id: '8', code: 'DIV-08', division: 'Construction & Projects', moduleOwner: 'Project Mgmt', status: 'Pending Phase 2', tone: 'neutral', updatedAt: '2026-12-22' },
];
