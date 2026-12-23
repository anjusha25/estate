import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Clock,
  Landmark,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { X } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { DivisionShell } from '@/components/divisions/DivisionShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useNotifications } from '@/hooks/useNotifications';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { formatCurrency } from '@/utils/format';

type FinanceTab = 'dashboard' | 'income' | 'expenses';

interface DashboardSummary {
  currency: string;
  total_income_received: string;
  total_expenses_paid: string;
  net_profit_or_loss: string;
  pending_income: string;
  pending_payments: string;
  current_cash_balance: string;
  current_bank_balance: string;
  monthly_overview: Array<{
    month: string;
    income_received: string;
    expenses_paid: string;
    profit_or_loss: string;
  }>;
  recent_activity: Array<{
    entry_id: string;
    type: 'income' | 'expense';
    description: string;
    category: string;
    related_division: string;
    amount: string;
    date: string;
    payment_status: string;
  }>;
}

interface IncomeRow {
  id: number;
  income_reference: string;
  title: string;
  income_category: string;
  description: string;
  customer: number | null;
  customer_name?: string;
  rental_property: number | null;
  rental_property_title?: string;
  property_asset: number | null;
  property_asset_reference?: string;
  source_division: string;
  amount: string;
  received_amount: string;
  effective_received_amount: string;
  income_date: string;
  payment_method: string;
  payment_reference: string;
  payment_status: string;
  remarks: string;
}

interface ExpenseRow {
  id: number;
  expense_reference: string;
  title: string;
  expense_category: string;
  description: string;
  vendor_or_payee_name: string;
  source_division: string;
  property_asset: number | null;
  property_asset_reference?: string;
  amount: string;
  paid_amount: string;
  effective_paid_amount: string;
  expense_date: string;
  payment_method: string;
  payment_reference: string;
  payment_status: string;
  remarks: string;
  supporting_document?: string | null;
}

interface SelectOption {
  id: number;
  label: string;
  sub?: string;
}

const INCOME_CATEGORIES = [
  { value: 'rental_company_owned', label: 'Rental Income (Company-Owned)' },
  { value: 'rental_management_fee', label: 'Rental Management Fee' },
  { value: 'property_sales', label: 'Property Sales Income' },
  { value: 'brokerage_service', label: 'Brokerage & Service Income' },
  { value: 'marketing_service', label: 'Marketing Service Income' },
  { value: 'other', label: 'Other Company Income' },
];

const EXPENSE_CATEGORIES = [
  { value: 'marketing_advertising', label: 'Marketing & Advertising' },
  { value: 'rental_operations', label: 'Property Operating Expenses' },
  { value: 'office_admin', label: 'Office & Administrative' },
  { value: 'employee_salary', label: 'Employee-Related / Salaries' },
  { value: 'maintenance', label: 'Maintenance Expenses' },
  { value: 'legal_documentation', label: 'Legal & Documentation' },
  { value: 'tax_statutory', label: 'Taxes & Statutory' },
  { value: 'other', label: 'Other Company Expenses' },
];

const PAYMENT_METHODS = [
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

const SOURCE_DIVISIONS = [
  { value: '01', label: 'Div 01 — Marketplace' },
  { value: '02', label: 'Div 02 — Property Portfolio' },
  { value: '03', label: 'Div 03 — CRM & Customers' },
  { value: '04', label: 'Div 04 — Rentals' },
  { value: '07', label: 'Div 05 — Finance' },
  { value: '09', label: 'Div 06 — Marketing' },
  { value: '11', label: 'Div 07 — Admin & HR' },
];

function statusTone(s: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (s === 'received' || s === 'paid') return 'success';
  if (s === 'partially_received' || s === 'partially_paid') return 'warning';
  if (s === 'rejected' || s === 'cancelled') return 'danger';
  return 'neutral';
}

function humanize(val: string): string {
  return val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function FinanceModal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-surface p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const emptyIncomeForm = {
  title: '',
  income_category: 'brokerage_service',
  description: '',
  customer: '',
  rental_property: '',
  property_asset: '',
  source_division: '07',
  amount: '',
  received_amount: '',
  income_date: todayISO(),
  payment_method: 'bank_transfer',
  payment_reference: '',
  payment_status: 'pending',
  remarks: '',
};

const emptyExpenseForm = {
  title: '',
  expense_category: 'marketing_advertising',
  description: '',
  vendor_or_payee_name: '',
  source_division: '09',
  property_asset: '',
  amount: '',
  paid_amount: '',
  expense_date: todayISO(),
  payment_method: 'bank_transfer',
  payment_reference: '',
  payment_status: 'pending',
  remarks: '',
};

export function Division07FinancePage() {
  const { notify } = useNotifications();
  const [activeTab, setActiveTab] = useState<FinanceTab>('dashboard');

  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [incomes, setIncomes] = useState<IncomeRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [customers, setCustomers] = useState<SelectOption[]>([]);
  const [rentalProps, setRentalProps] = useState<SelectOption[]>([]);
  const [assets, setAssets] = useState<SelectOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Modals
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [editingIncomeId, setEditingIncomeId] = useState<number | null>(null);
  const [incomeForm, setIncomeForm] = useState({ ...emptyIncomeForm });

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [expenseForm, setExpenseForm] = useState({ ...emptyExpenseForm });
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const loadReferenceData = useCallback(async () => {
    const [custRes, rentRes, assetRes] = await Promise.all([
      platformApi.crm.listCustomers().catch(() => ({ results: [] })),
      platformApi.rentals.listProperties().catch(() => ({ results: [] })),
      platformApi.assets.listAssets().catch(() => ({ results: [] })),
    ]);
    const custArr = Array.isArray(custRes) ? custRes : custRes?.results ?? [];
    setCustomers(
      custArr.map((c: { id: number; full_name?: string; name?: string }) => ({
        id: c.id,
        label: c.full_name || c.name || `Customer #${c.id}`,
      }))
    );
    const rentArr = Array.isArray(rentRes) ? rentRes : rentRes?.results ?? [];
    setRentalProps(
      rentArr.map((r: { id: number; property_name?: string; title?: string; is_company_owned?: boolean; ownership_type?: string }) => ({
        id: r.id,
        label: r.property_name || r.title || `Rental #${r.id}`,
        sub: r.is_company_owned === false || r.ownership_type === 'third_party_owned' ? 'Third-party' : 'Company-owned',
      }))
    );
    const assetArr = Array.isArray(assetRes) ? assetRes : assetRes?.results ?? [];
    setAssets(
      assetArr.map((a: { id: number; property_name?: string; reference_number?: string }) => ({
        id: a.id,
        label: `${a.reference_number || a.id} — ${a.property_name || 'Asset'}`,
      }))
    );
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dashParams: Record<string, string> = {};
      if (dateFrom) dashParams.date_from = dateFrom;
      if (dateTo) dashParams.date_to = dateTo;

      const listParams: Record<string, string> = {};
      if (search.trim()) listParams.search = search.trim();
      if (statusFilter) listParams.payment_status = statusFilter;
      if (dateFrom) listParams.date_from = dateFrom;
      if (dateTo) listParams.date_to = dateTo;

      const [dashRes, incRes, expRes] = await Promise.all([
        platformApi.finance.getDashboard(dashParams),
        platformApi.finance.listIncomes({
          ...listParams,
          ...(activeTab === 'income' && catFilter ? { income_category: catFilter } : {}),
        }),
        platformApi.finance.listExpenses({
          ...listParams,
          ...(activeTab === 'expenses' && catFilter ? { expense_category: catFilter } : {}),
        }),
      ]);
      setDashboard(dashRes as DashboardSummary);
      setIncomes(Array.isArray(incRes) ? incRes : incRes?.results ?? []);
      setExpenses(Array.isArray(expRes) ? expRes : expRes?.results ?? []);
    } catch (err) {
      setError((err as ApiError).message || 'Unable to load Finance data from backend.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, catFilter, dateFrom, dateTo, search, statusFilter]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openAddIncome = () => {
    setEditingIncomeId(null);
    setIncomeForm({ ...emptyIncomeForm, income_date: todayISO() });
    setIncomeModalOpen(true);
  };

  const openEditIncome = (row: IncomeRow) => {
    setEditingIncomeId(row.id);
    setIncomeForm({
      title: row.title || '',
      income_category: row.income_category,
      description: row.description || '',
      customer: row.customer ? String(row.customer) : '',
      rental_property: row.rental_property ? String(row.rental_property) : '',
      property_asset: row.property_asset ? String(row.property_asset) : '',
      source_division: row.source_division || '07',
      amount: row.amount || '',
      received_amount: row.received_amount || '',
      income_date: row.income_date || todayISO(),
      payment_method: row.payment_method || 'bank_transfer',
      payment_reference: row.payment_reference || '',
      payment_status: row.payment_status || 'pending',
      remarks: row.remarks || '',
    });
    setIncomeModalOpen(true);
  };

  const handleSaveIncome = async () => {
    if (!incomeForm.description.trim() || !incomeForm.amount) {
      notify('Validation Error', 'Description and Amount (INR) are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: incomeForm.title.trim(),
        income_category: incomeForm.income_category,
        description: incomeForm.description.trim(),
        source_division: incomeForm.source_division,
        amount: incomeForm.amount,
        received_amount:
          incomeForm.payment_status === 'partially_received'
            ? incomeForm.received_amount || '0.00'
            : incomeForm.payment_status === 'received'
              ? incomeForm.amount
              : '0.00',
        income_date: incomeForm.income_date,
        payment_method: incomeForm.payment_method,
        payment_reference: incomeForm.payment_reference.trim(),
        payment_status: incomeForm.payment_status,
        remarks: incomeForm.remarks.trim(),
        customer: incomeForm.customer ? Number(incomeForm.customer) : null,
        rental_property: incomeForm.rental_property ? Number(incomeForm.rental_property) : null,
        property_asset: incomeForm.property_asset ? Number(incomeForm.property_asset) : null,
      };
      if (editingIncomeId) {
        await platformApi.finance.updateIncome(editingIncomeId, payload);
        notify('Income Updated', 'Company income entry saved to database.', 'success');
      } else {
        await platformApi.finance.createIncome(payload);
        notify('Income Recorded', 'New company income entry created.', 'success');
      }
      setIncomeModalOpen(false);
      void loadData();
    } catch (err) {
      notify('Save Failed', (err as ApiError).message || 'Could not save income entry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIncome = async (id: number) => {
    if (!window.confirm('Remove this income entry?')) return;
    try {
      await platformApi.finance.deleteIncome(id);
      notify('Income Removed', 'Income entry has been archived.', 'success');
      void loadData();
    } catch (err) {
      notify('Delete Failed', (err as ApiError).message || 'Could not delete income entry.', 'error');
    }
  };

  const openAddExpense = () => {
    setEditingExpenseId(null);
    setExpenseForm({ ...emptyExpenseForm, expense_date: todayISO() });
    setExpenseFile(null);
    setExpenseModalOpen(true);
  };

  const openEditExpense = (row: ExpenseRow) => {
    setEditingExpenseId(row.id);
    setExpenseForm({
      title: row.title || '',
      expense_category: row.expense_category,
      description: row.description || '',
      vendor_or_payee_name: row.vendor_or_payee_name || '',
      source_division: row.source_division || '09',
      property_asset: row.property_asset ? String(row.property_asset) : '',
      amount: row.amount || '',
      paid_amount: row.paid_amount || '',
      expense_date: row.expense_date || todayISO(),
      payment_method: row.payment_method || 'bank_transfer',
      payment_reference: row.payment_reference || '',
      payment_status: row.payment_status || 'pending',
      remarks: row.remarks || '',
    });
    setExpenseFile(null);
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = async () => {
    if (!expenseForm.description.trim() || !expenseForm.amount) {
      notify('Validation Error', 'Description and Amount (INR) are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const paidVal =
        expenseForm.payment_status === 'partially_paid'
          ? expenseForm.paid_amount || '0.00'
          : expenseForm.payment_status === 'paid'
            ? expenseForm.amount
            : '0.00';

      let payload: Record<string, unknown> | FormData;
      if (expenseFile) {
        const fd = new FormData();
        fd.append('title', expenseForm.title.trim());
        fd.append('expense_category', expenseForm.expense_category);
        fd.append('description', expenseForm.description.trim());
        fd.append('vendor_or_payee_name', expenseForm.vendor_or_payee_name.trim());
        fd.append('source_division', expenseForm.source_division);
        if (expenseForm.property_asset) fd.append('property_asset', expenseForm.property_asset);
        fd.append('amount', expenseForm.amount);
        fd.append('paid_amount', paidVal);
        fd.append('expense_date', expenseForm.expense_date);
        fd.append('payment_method', expenseForm.payment_method);
        fd.append('payment_reference', expenseForm.payment_reference.trim());
        fd.append('payment_status', expenseForm.payment_status);
        fd.append('remarks', expenseForm.remarks.trim());
        fd.append('supporting_document', expenseFile);
        payload = fd;
      } else {
        payload = {
          title: expenseForm.title.trim(),
          expense_category: expenseForm.expense_category,
          description: expenseForm.description.trim(),
          vendor_or_payee_name: expenseForm.vendor_or_payee_name.trim(),
          source_division: expenseForm.source_division,
          property_asset: expenseForm.property_asset ? Number(expenseForm.property_asset) : null,
          amount: expenseForm.amount,
          paid_amount: paidVal,
          expense_date: expenseForm.expense_date,
          payment_method: expenseForm.payment_method,
          payment_reference: expenseForm.payment_reference.trim(),
          payment_status: expenseForm.payment_status,
          remarks: expenseForm.remarks.trim(),
        };
      }

      if (editingExpenseId) {
        await platformApi.finance.updateExpense(editingExpenseId, payload);
        notify('Expense Updated', 'Expense record saved to database.', 'success');
      } else {
        await platformApi.finance.createExpense(payload);
        notify('Expense Recorded', 'New company expense entry created.', 'success');
      }
      setExpenseModalOpen(false);
      void loadData();
    } catch (err) {
      notify('Save Failed', (err as ApiError).message || 'Could not save expense entry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm('Remove this expense entry?')) return;
    try {
      await platformApi.finance.deleteExpense(id);
      notify('Expense Removed', 'Expense entry has been archived.', 'success');
      void loadData();
    } catch (err) {
      notify('Delete Failed', (err as ApiError).message || 'Could not delete expense entry.', 'error');
    }
  };

  const chartData = (dashboard?.monthly_overview ?? []).map((m) => ({
    month: m.month,
    Income: Number(m.income_received),
    Expenses: Number(m.expenses_paid),
    Profit: Number(m.profit_or_loss),
  }));

  return (
    <DivisionShell
      divisionNumber="05"
      title="Finance Management"
      description="Centralized company financial overview with three streamlined sections: Finance Dashboard, Company Income, and Company Expenses & Payments in INR (₹)."
      scopeLabel="Company Finance • INR (₹)"
      tabs={[
        { id: 'dashboard', label: 'Finance Dashboard' },
        { id: 'income', label: 'Company Income', count: incomes.length },
        { id: 'expenses', label: 'Company Expenses & Payments', count: expenses.length },
      ]}
      activeTab={activeTab}
      onTabChange={(id) => {
        setActiveTab(id as FinanceTab);
        setCatFilter('');
        setStatusFilter('');
        setSearch('');
      }}
      headerActions={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={openAddIncome}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Income
          </Button>
          <Button size="sm" onClick={openAddExpense}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Expense
          </Button>
        </div>
      }
    >
      {error && <ErrorState title="Finance API Error" description={error} />}
      {loading && !dashboard ? (
        <LoadingIndicator label="Loading live Finance records from MySQL..." />
      ) : null}

      {/* SECTION 1: FINANCE DASHBOARD */}
      {activeTab === 'dashboard' && dashboard && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Company Income Received"
              value={formatCurrency(dashboard.total_income_received)}
              sublabel="Actual received only"
              icon={<ArrowUpRight className="h-4 w-4 text-emerald-600" />}
            />
            <KpiCard
              label="Total Company Expenses Paid"
              value={formatCurrency(dashboard.total_expenses_paid)}
              sublabel="Actual paid only"
              icon={<ArrowDownRight className="h-4 w-4 text-rose-600" />}
            />
            <KpiCard
              label="Net Profit / Loss"
              value={formatCurrency(dashboard.net_profit_or_loss)}
              sublabel="Received − Paid"
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <KpiCard
              label="Pending Income"
              value={formatCurrency(dashboard.pending_income)}
              sublabel="Not yet received"
              icon={<Clock className="h-4 w-4 text-amber-600" />}
            />
            <KpiCard
              label="Pending Payments"
              value={formatCurrency(dashboard.pending_payments)}
              sublabel="Unpaid expenses"
              icon={<Banknote className="h-4 w-4 text-amber-600" />}
            />
            <KpiCard
              label="Current Cash Balance"
              value={formatCurrency(dashboard.current_cash_balance)}
              sublabel="Cash accounts net"
              icon={<Wallet className="h-4 w-4" />}
            />
            <KpiCard
              label="Current Bank Balance"
              value={formatCurrency(dashboard.current_bank_balance)}
              sublabel="Bank accounts net"
              icon={<Building2 className="h-4 w-4" />}
            />
            <KpiCard
              label="Total Liquid Balance"
              value={formatCurrency(
                Number(dashboard.current_cash_balance) + Number(dashboard.current_bank_balance)
              )}
              sublabel="Cash + Bank (INR)"
              icon={<Landmark className="h-4 w-4" />}
            />
          </div>

          {/* Monthly Overview Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Monthly Income vs Expenses & Profit/Loss</CardTitle>
              <CardDescription>Computed from actual received income and paid expenses in INR (₹)</CardDescription>
            </CardHeader>
            <CardContent>
              {chartData.length === 0 ? (
                <EmptyState
                  title="No Monthly Transactions Yet"
                  description="Record received income or paid expenses to view the monthly comparison chart."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip formatter={(val) => formatCurrency(Number(val ?? 0))} />
                      <Legend />
                      <Bar dataKey="Income" fill="#059669" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Expenses" fill="#e11d48" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Profit" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Financial Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Financial Activity</CardTitle>
              <CardDescription>Latest income and expense entries across connected divisions</CardDescription>
            </CardHeader>
            <CardContent>
              {dashboard.recent_activity.length === 0 ? (
                <EmptyState
                  title="No Financial Activity"
                  description="Add your first income or expense entry to see activity here."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-4">Entry ID</th>
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Description</th>
                        <th className="py-2 pr-4">Category</th>
                        <th className="py-2 pr-4">Division</th>
                        <th className="py-2 pr-4 text-right">Amount (₹)</th>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {dashboard.recent_activity.map((item) => (
                        <tr key={`${item.type}-${item.entry_id}`} className="hover:bg-muted/40">
                          <td className="py-2.5 pr-4 font-mono text-xs">{item.entry_id}</td>
                          <td className="py-2.5 pr-4 capitalize">{item.type}</td>
                          <td className="py-2.5 pr-4 font-medium">{item.description}</td>
                          <td className="py-2.5 pr-4 text-xs text-muted-foreground">{humanize(item.category)}</td>
                          <td className="py-2.5 pr-4 text-xs">Div {item.related_division}</td>
                          <td className="py-2.5 pr-4 text-right font-semibold">
                            {formatCurrency(item.amount)}
                          </td>
                          <td className="py-2.5 pr-4 text-xs">{item.date}</td>
                          <td className="py-2.5">
                            <StatusBadge label={humanize(item.payment_status)} tone={statusTone(item.payment_status)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* SECTION 2: COMPANY INCOME */}
      {activeTab === 'income' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <KpiCard
              label="Total Received Income"
              value={formatCurrency(dashboard?.total_income_received ?? 0)}
              sublabel="Included in Net Profit / Loss"
              icon={<ArrowUpRight className="h-4 w-4 text-emerald-600" />}
            />
            <KpiCard
              label="Pending Income"
              value={formatCurrency(dashboard?.pending_income ?? 0)}
              sublabel="Excluded until received"
              icon={<Clock className="h-4 w-4 text-amber-600" />}
            />
          </div>

          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search income ID, title, customer..."
                    className="pl-8"
                  />
                </div>
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Categories</option>
                  {INCOME_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="partially_received">Partially Received</option>
                  <option value="received">Received</option>
                </select>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" />
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Company Income Records</CardTitle>
                <CardDescription>
                  Third-party owner rent and security deposits must never be recorded as company income.
                </CardDescription>
              </div>
              <Button size="sm" onClick={openAddIncome}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Income
              </Button>
            </CardHeader>
            <CardContent>
              {incomes.length === 0 ? (
                <EmptyState
                  title="No Company Income Entries"
                  description="Click 'Add Income' to record verified company earnings in INR."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Income ID</th>
                        <th className="py-2 pr-3">Title / Description</th>
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Linked Customer / Property</th>
                        <th className="py-2 pr-3 text-right">Amount</th>
                        <th className="py-2 pr-3 text-right">Received</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {incomes.map((row) => (
                        <tr key={row.id} className="hover:bg-muted/40">
                          <td className="py-2.5 pr-3 font-mono text-xs">{row.income_reference}</td>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium">{row.title || row.description}</p>
                            {row.title && <p className="text-xs text-muted-foreground">{row.description}</p>}
                          </td>
                          <td className="py-2.5 pr-3 text-xs">{humanize(row.income_category)}</td>
                          <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                            {row.customer_name || row.rental_property_title || row.property_asset_reference || '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold">{formatCurrency(row.amount)}</td>
                          <td className="py-2.5 pr-3 text-right text-emerald-700">
                            {formatCurrency(row.effective_received_amount)}
                          </td>
                          <td className="py-2.5 pr-3 text-xs">{row.income_date}</td>
                          <td className="py-2.5 pr-3">
                            <StatusBadge label={humanize(row.payment_status)} tone={statusTone(row.payment_status)} />
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => openEditIncome(row)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => void handleDeleteIncome(row.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* SECTION 3: COMPANY EXPENSES & PAYMENTS */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <KpiCard
              label="Total Paid Expenses"
              value={formatCurrency(dashboard?.total_expenses_paid ?? 0)}
              sublabel="Included in Net Profit / Loss"
              icon={<ArrowDownRight className="h-4 w-4 text-rose-600" />}
            />
            <KpiCard
              label="Pending Payments"
              value={formatCurrency(dashboard?.pending_payments ?? 0)}
              sublabel="Unpaid bills excluded from Profit/Loss"
              icon={<Banknote className="h-4 w-4 text-amber-600" />}
            />
          </div>

          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search expense ID, title, vendor..."
                    className="pl-8"
                  />
                </div>
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Categories</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="paid">Paid</option>
                </select>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" />
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Company Expenses & Payments</CardTitle>
                <CardDescription>
                  Includes marketing & advertising payments, operating costs, maintenance, and employee-related expenses.
                </CardDescription>
              </div>
              <Button size="sm" onClick={openAddExpense}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Expense
              </Button>
            </CardHeader>
            <CardContent>
              {expenses.length === 0 ? (
                <EmptyState
                  title="No Company Expense Entries"
                  description="Click 'Add Expense' to record marketing, operating, or vendor payments in INR."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Expense ID</th>
                        <th className="py-2 pr-3">Title / Description</th>
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Vendor / Payee</th>
                        <th className="py-2 pr-3 text-right">Amount</th>
                        <th className="py-2 pr-3 text-right">Paid</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {expenses.map((row) => (
                        <tr key={row.id} className="hover:bg-muted/40">
                          <td className="py-2.5 pr-3 font-mono text-xs">{row.expense_reference}</td>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium">{row.title || row.description}</p>
                            {row.title && <p className="text-xs text-muted-foreground">{row.description}</p>}
                          </td>
                          <td className="py-2.5 pr-3 text-xs">{humanize(row.expense_category)}</td>
                          <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                            {row.vendor_or_payee_name || '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold">{formatCurrency(row.amount)}</td>
                          <td className="py-2.5 pr-3 text-right text-rose-700">
                            {formatCurrency(row.effective_paid_amount)}
                          </td>
                          <td className="py-2.5 pr-3 text-xs">{row.expense_date}</td>
                          <td className="py-2.5 pr-3">
                            <StatusBadge label={humanize(row.payment_status)} tone={statusTone(row.payment_status)} />
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => openEditExpense(row)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => void handleDeleteExpense(row.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Income Add/Edit Modal */}
      <FinanceModal
        open={incomeModalOpen}
        onClose={() => setIncomeModalOpen(false)}
        title={editingIncomeId ? 'Edit Company Income' : 'Add Company Income'}
        description="All amounts are recorded in Indian Rupees (₹)."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Income Title</Label>
            <Input
              value={incomeForm.title}
              onChange={(e) => setIncomeForm({ ...incomeForm, title: e.target.value })}
              placeholder="e.g., Brokerage Fee — Villa Sale"
            />
          </div>
          <div>
            <Label>Category *</Label>
            <select
              value={incomeForm.income_category}
              onChange={(e) => setIncomeForm({ ...incomeForm, income_category: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {INCOME_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Source Division</Label>
            <select
              value={incomeForm.source_division}
              onChange={(e) => setIncomeForm({ ...incomeForm, source_division: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {SOURCE_DIVISIONS.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label>Description *</Label>
            <Input
              value={incomeForm.description}
              onChange={(e) => setIncomeForm({ ...incomeForm, description: e.target.value })}
              placeholder="Details of the company income"
            />
          </div>
          <div>
            <Label>Amount (₹) *</Label>
            <Input
              type="number"
              step="0.01"
              value={incomeForm.amount}
              onChange={(e) => setIncomeForm({ ...incomeForm, amount: e.target.value })}
            />
          </div>
          <div>
            <Label>Income Date *</Label>
            <Input
              type="date"
              value={incomeForm.income_date}
              onChange={(e) => setIncomeForm({ ...incomeForm, income_date: e.target.value })}
            />
          </div>
          <div>
            <Label>Payment Status *</Label>
            <select
              value={incomeForm.payment_status}
              onChange={(e) => setIncomeForm({ ...incomeForm, payment_status: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="pending">Pending</option>
              <option value="partially_received">Partially Received</option>
              <option value="received">Received</option>
            </select>
          </div>
          {incomeForm.payment_status === 'partially_received' && (
            <div>
              <Label>Received Amount (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                value={incomeForm.received_amount}
                onChange={(e) => setIncomeForm({ ...incomeForm, received_amount: e.target.value })}
              />
            </div>
          )}
          <div>
            <Label>Payment Method</Label>
            <select
              value={incomeForm.payment_method}
              onChange={(e) => setIncomeForm({ ...incomeForm, payment_method: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Payment Reference</Label>
            <Input
              value={incomeForm.payment_reference}
              onChange={(e) => setIncomeForm({ ...incomeForm, payment_reference: e.target.value })}
              placeholder="UTR / Cheque / Receipt #"
            />
          </div>
          <div>
            <Label>Related Customer (Optional)</Label>
            <select
              value={incomeForm.customer}
              onChange={(e) => setIncomeForm({ ...incomeForm, customer: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">None</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Related Rental Property (Optional)</Label>
            <select
              value={incomeForm.rental_property}
              onChange={(e) => setIncomeForm({ ...incomeForm, rental_property: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">None</option>
              {rentalProps.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} ({r.sub})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label>Related Company Asset (Optional)</Label>
            <select
              value={incomeForm.property_asset}
              onChange={(e) => setIncomeForm({ ...incomeForm, property_asset: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">None</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label>Remarks</Label>
            <Input
              value={incomeForm.remarks}
              onChange={(e) => setIncomeForm({ ...incomeForm, remarks: e.target.value })}
              placeholder="Optional notes"
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setIncomeModalOpen(false)}>Cancel</Button>
          <Button disabled={saving} onClick={() => void handleSaveIncome()}>
            {saving ? 'Saving...' : editingIncomeId ? 'Update Income' : 'Save Income'}
          </Button>
        </div>
      </FinanceModal>

      {/* Expense Add/Edit Modal */}
      <FinanceModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title={editingExpenseId ? 'Edit Company Expense' : 'Add Company Expense'}
        description="Record marketing, operating, maintenance, or vendor payments in INR (₹)."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Expense Title</Label>
            <Input
              value={expenseForm.title}
              onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
              placeholder="e.g., Meta Ads Campaign Payment"
            />
          </div>
          <div>
            <Label>Category *</Label>
            <select
              value={expenseForm.expense_category}
              onChange={(e) => setExpenseForm({ ...expenseForm, expense_category: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Source Division</Label>
            <select
              value={expenseForm.source_division}
              onChange={(e) => setExpenseForm({ ...expenseForm, source_division: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {SOURCE_DIVISIONS.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label>Description *</Label>
            <Input
              value={expenseForm.description}
              onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
              placeholder="Expense description"
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Vendor / Recipient Name</Label>
            <Input
              value={expenseForm.vendor_or_payee_name}
              onChange={(e) => setExpenseForm({ ...expenseForm, vendor_or_payee_name: e.target.value })}
              placeholder="Agency, supplier, or payee name"
            />
          </div>
          <div>
            <Label>Amount (₹) *</Label>
            <Input
              type="number"
              step="0.01"
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
            />
          </div>
          <div>
            <Label>Expense Date *</Label>
            <Input
              type="date"
              value={expenseForm.expense_date}
              onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
            />
          </div>
          <div>
            <Label>Payment Status *</Label>
            <select
              value={expenseForm.payment_status}
              onChange={(e) => setExpenseForm({ ...expenseForm, payment_status: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="pending">Pending</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          {expenseForm.payment_status === 'partially_paid' && (
            <div>
              <Label>Paid Amount (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                value={expenseForm.paid_amount}
                onChange={(e) => setExpenseForm({ ...expenseForm, paid_amount: e.target.value })}
              />
            </div>
          )}
          <div>
            <Label>Payment Method</Label>
            <select
              value={expenseForm.payment_method}
              onChange={(e) => setExpenseForm({ ...expenseForm, payment_method: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Payment Reference</Label>
            <Input
              value={expenseForm.payment_reference}
              onChange={(e) => setExpenseForm({ ...expenseForm, payment_reference: e.target.value })}
              placeholder="UTR / Cheque / Invoice #"
            />
          </div>
          <div>
            <Label>Related Property Asset (Optional)</Label>
            <select
              value={expenseForm.property_asset}
              onChange={(e) => setExpenseForm({ ...expenseForm, property_asset: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">None</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Supporting Document (Optional)</Label>
            <Input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => setExpenseFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Remarks</Label>
            <Input
              value={expenseForm.remarks}
              onChange={(e) => setExpenseForm({ ...expenseForm, remarks: e.target.value })}
              placeholder="Optional notes"
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setExpenseModalOpen(false)}>Cancel</Button>
          <Button disabled={saving} onClick={() => void handleSaveExpense()}>
            {saving ? 'Saving...' : editingExpenseId ? 'Update Expense' : 'Save Expense'}
          </Button>
        </div>
      </FinanceModal>
    </DivisionShell>
  );
}
