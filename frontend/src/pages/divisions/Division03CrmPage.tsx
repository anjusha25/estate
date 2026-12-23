import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  History,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { Pagination } from '@/components/common/Pagination';
import { StatusBadge } from '@/components/common/StatusBadge';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { DivisionShell } from '@/components/divisions/DivisionShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { usePagination } from '@/hooks/usePagination';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import type { StatusTone } from '@/types/common';
import { formatCurrency, formatDate } from '@/utils/format';

interface MarketplaceOption {
  id: number;
  reference_number: string;
  title: string;
}

interface EnquiryHistoryItem {
  id: number;
  previous_status: string;
  new_status: string;
  reason: string;
  changed_by_email?: string;
  created_at: string;
}

interface EnquiryRecord {
  id: number;
  reference_number: string;
  customer_name: string;
  mobile_number: string;
  email: string;
  address: string;
  preferred_contact_method: string;
  interested_listing: number | null;
  interested_listing_title?: string;
  interested_listing_reference?: string;
  property_type: string;
  preferred_location: string;
  budget_inr: string | null;
  property_purpose: 'buying' | 'renting';
  property_requirements: string;
  additional_description: string;
  enquiry_date: string | null;
  enquiry_source: string;
  subject: string;
  description: string;
  assigned_employee_email?: string;
  internal_remarks: string;
  status: 'new' | 'under_review' | 'approved' | 'rejected';
  rejection_reason: string;
  reviewed_by_email?: string;
  reviewed_at?: string | null;
  customer: number | null;
  customer_code?: string;
  status_history: EnquiryHistoryItem[];
  created_at: string;
}

interface LinkedEnquirySummary {
  id: number;
  reference_number: string;
  interested_listing_title: string;
  property_type: string;
  preferred_location: string;
  budget_inr: string | null;
  property_purpose: string;
  property_requirements: string;
  enquiry_source: string;
  enquiry_date: string | null;
  reviewed_by_email: string;
  reviewed_at: string | null;
  status: string;
}

interface CustomerRecord {
  id: number;
  customer_code: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  status: 'active' | 'inactive' | 'vip' | 'blocked';
  notes: string;
  approved_enquiries: LinkedEnquirySummary[];
  linked_enquiries_count: number;
  created_at: string;
}

const STATUS_TONE: Record<string, StatusTone> = {
  new: 'info',
  under_review: 'warning',
  approved: 'success',
  rejected: 'danger',
  active: 'success',
  vip: 'info',
  inactive: 'neutral',
  blocked: 'danger',
};

const SOURCE_LABELS: Record<string, string> = {
  website: 'Website',
  phone: 'Phone',
  walk_in: 'Walk-in',
  email: 'Email',
  sales_support: 'Sales Support',
  marketplace: 'Property Marketplace',
  other: 'Other',
};

export function Division03CrmPage() {
  const { auth } = useAuth();
  const { notify } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('subsection') === 'customers' ? 'customers' : 'enquiries';
  const [activeTab, setActiveTab] = useState<'enquiries' | 'customers'>(initialTab);

  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [listings, setListings] = useState<MarketplaceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [enqStatusFilter, setEnqStatusFilter] = useState<string>('all');
  const [enqSourceFilter, setEnqSourceFilter] = useState<string>('all');
  const [enqSearch, setEnqSearch] = useState('');
  const [custSearch, setCustSearch] = useState('');
  const [custStatusFilter, setCustStatusFilter] = useState<string>('all');

  const canManage =
    auth.userCategory === 'company_admin' || auth.userCategory === 'company_employee';
  const canApprove =
    auth.userCategory === 'company_admin' || auth.userCategory === 'company_employee';

  // Add / Edit Enquiry Modal
  const [enqFormOpen, setEnqFormOpen] = useState(false);
  const [editingEnq, setEditingEnq] = useState<EnquiryRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [eName, setEName] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eEmail, setEEmail] = useState('');
  const [eAddress, setEAddress] = useState('');
  const [eContact, setEContact] = useState('phone');
  const [eListingId, setEListingId] = useState('');
  const [ePropType, setEPropType] = useState('Residential');
  const [eLocation, setELocation] = useState('');
  const [eBudget, setEBudget] = useState('');
  const [ePurpose, setEPurpose] = useState<'buying' | 'renting'>('buying');
  const [eReqs, setEReqs] = useState('');
  const [eAddDesc, setEAddDesc] = useState('');
  const [eDate, setEDate] = useState(new Date().toISOString().slice(0, 10));
  const [eSource, setESource] = useState('website');
  const [eSubject, setESubject] = useState('');
  const [eDesc, setEDesc] = useState('');
  const [eRemarks, setERemarks] = useState('');

  // Enquiry Review Modal
  const [selectedEnq, setSelectedEnq] = useState<EnquiryRecord | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Customer Detail / Edit Modal
  const [selectedCust, setSelectedCust] = useState<CustomerRecord | null>(null);
  const [custEditStatus, setCustEditStatus] = useState<CustomerRecord['status']>('active');
  const [custEditNotes, setCustEditNotes] = useState('');
  const [custEditAddress, setCustEditAddress] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [enqRes, custRes, propRes] = await Promise.all([
        platformApi.crm.listEnquiries({ page_size: 100 }),
        platformApi.crm.listCustomers({ page_size: 100 }),
        platformApi.marketplace.listPublicProperties({ page_size: 100 }).catch(() => ({ results: [] })),
      ]);

      setEnquiries(Array.isArray(enqRes) ? enqRes : enqRes?.results ?? []);
      setCustomers(Array.isArray(custRes) ? custRes : custRes?.results ?? []);
      setListings(Array.isArray(propRes) ? propRes : propRes?.results ?? []);
    } catch (err) {
      setError((err as ApiError)?.message || 'Unable to load CRM records from backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredEnquiries = useMemo(() => {
    return enquiries.filter((item) => {
      if (enqStatusFilter !== 'all' && item.status !== enqStatusFilter) return false;
      if (enqSourceFilter !== 'all' && item.enquiry_source !== enqSourceFilter) return false;
      if (enqSearch.trim()) {
        const q = enqSearch.trim().toLowerCase();
        const hay = `${item.reference_number} ${item.customer_name} ${item.mobile_number} ${item.email} ${item.property_type} ${item.preferred_location} ${item.interested_listing_title ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enquiries, enqStatusFilter, enqSourceFilter, enqSearch]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (custStatusFilter !== 'all' && c.status !== custStatusFilter) return false;
      if (custSearch.trim()) {
        const q = custSearch.trim().toLowerCase();
        const hay = `${c.customer_code} ${c.full_name} ${c.email} ${c.phone} ${c.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [customers, custStatusFilter, custSearch]);

  const enqPager = usePagination(filteredEnquiries, 8);
  const custPager = usePagination(filteredCustomers, 8);

  const openAddEnquiry = () => {
    setEditingEnq(null);
    setEName('');
    setEPhone('');
    setEEmail('');
    setEAddress('');
    setEContact('phone');
    setEListingId('');
    setEPropType('Residential');
    setELocation('');
    setEBudget('');
    setEPurpose('buying');
    setEReqs('');
    setEAddDesc('');
    setEDate(new Date().toISOString().slice(0, 10));
    setESource('website');
    setESubject('');
    setEDesc('');
    setERemarks('');
    setEnqFormOpen(true);
  };

  const openEditEnquiry = (item: EnquiryRecord) => {
    setEditingEnq(item);
    setEName(item.customer_name);
    setEPhone(item.mobile_number);
    setEEmail(item.email);
    setEAddress(item.address);
    setEContact(item.preferred_contact_method || 'phone');
    setEListingId(item.interested_listing ? String(item.interested_listing) : '');
    setEPropType(item.property_type);
    setELocation(item.preferred_location);
    setEBudget(item.budget_inr || '');
    setEPurpose(item.property_purpose);
    setEReqs(item.property_requirements);
    setEAddDesc(item.additional_description);
    setEDate(item.enquiry_date || new Date().toISOString().slice(0, 10));
    setESource(item.enquiry_source);
    setESubject(item.subject);
    setEDesc(item.description);
    setERemarks(item.internal_remarks);
    setEnqFormOpen(true);
  };

  const handleSaveEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eName.trim() || !ePhone.trim()) {
      notify('Validation Error', 'Customer name and mobile number are required.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        customer_name: eName.trim(),
        mobile_number: ePhone.trim(),
        email: eEmail.trim(),
        address: eAddress.trim(),
        preferred_contact_method: eContact,
        interested_listing: eListingId ? Number(eListingId) : null,
        property_type: ePropType.trim(),
        preferred_location: eLocation.trim(),
        budget_inr: eBudget || null,
        property_purpose: ePurpose,
        property_requirements: eReqs.trim(),
        additional_description: eAddDesc.trim(),
        enquiry_date: eDate || null,
        enquiry_source: eSource,
        subject: eSubject.trim(),
        description: eDesc.trim(),
        internal_remarks: eRemarks.trim(),
      };
      if (editingEnq) {
        await platformApi.crm.updateEnquiry(editingEnq.id, payload);
        notify('Enquiry Updated', `${editingEnq.reference_number} updated.`, 'success');
      } else {
        const created = await platformApi.crm.createEnquiry(payload);
        notify('Enquiry Created', `${created.reference_number} added to Enquiry Management.`, 'success');
      }
      setEnqFormOpen(false);
      await loadData();
    } catch (err) {
      notify('Save Failed', (err as ApiError)?.message || 'Could not save enquiry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewEnquiry = async (action: 'under_review' | 'approve' | 'reject') => {
    if (!selectedEnq) return;
    if (action === 'reject' && !reviewNote.trim()) {
      notify('Reason Required', 'Please provide a rejection reason.', 'warning');
      return;
    }
    setActionBusy(true);
    try {
      const res = await platformApi.crm.reviewEnquiry(selectedEnq.id, {
        action,
        reason: reviewNote.trim(),
      });
      setSelectedEnq(res.enquiry);
      setReviewNote('');
      if (action === 'approve') {
        notify(
          res.customer_created ? 'Enquiry Approved & Customer Created' : 'Enquiry Approved & Linked',
          res.customer_created
            ? `Customer ${res.customer.customer_code} created in Customer Management.`
            : `Linked to existing customer ${res.customer.customer_code} (no duplicate created).`,
          'success'
        );
      } else if (action === 'reject') {
        notify('Enquiry Rejected', 'No customer record was created.', 'info');
      } else {
        notify('Status Updated', 'Enquiry moved to Under Review.', 'info');
      }
      await loadData();
    } catch (err) {
      notify('Action Failed', (err as ApiError)?.message || 'Unable to process review.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const openCustomerDetail = (c: CustomerRecord) => {
    setSelectedCust(c);
    setCustEditStatus(c.status);
    setCustEditNotes(c.notes || '');
    setCustEditAddress(c.address || '');
  };

  const handleSaveCustomer = async () => {
    if (!selectedCust) return;
    setActionBusy(true);
    try {
      const updated = await platformApi.crm.updateCustomer(selectedCust.id, {
        status: custEditStatus,
        notes: custEditNotes,
        address: custEditAddress,
      });
      setSelectedCust(updated);
      notify('Customer Updated', `${updated.customer_code} saved.`, 'success');
      await loadData();
    } catch (err) {
      notify('Update Failed', (err as ApiError)?.message || 'Could not update customer.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const stats = useMemo(
    () => ({
      totalEnq: enquiries.length,
      newEnq: enquiries.filter((e) => e.status === 'new').length,
      underReview: enquiries.filter((e) => e.status === 'under_review').length,
      approvedEnq: enquiries.filter((e) => e.status === 'approved').length,
      totalCust: customers.length,
    }),
    [enquiries, customers]
  );

  return (
    <DivisionShell
      divisionNumber="03"
      title="CRM & Customer Management"
      description="Simple enquiry-based customer workflow: Customer Enquiry (including Sales Support) → Review → Approval → Customer Management."
      scopeLabel={auth.organizationName ?? 'Keystone Real Estate'}
      activeTab={activeTab}
      onTabChange={(id) => {
        const next = id === 'customers' ? 'customers' : 'enquiries';
        setActiveTab(next);
        setSearchParams({ subsection: next });
      }}
      tabs={[
        { id: 'enquiries', label: 'Enquiry Management', count: enquiries.length },
        { id: 'customers', label: 'Customer Management', count: customers.length },
      ]}
      headerActions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void loadData()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          {activeTab === 'enquiries' && canManage && (
            <Button size="sm" onClick={openAddEnquiry}>
              <Plus className="h-4 w-4" />
              Add Enquiry
            </Button>
          )}
        </div>
      }
    >
      {loading ? (
        <LoadingIndicator label="Loading CRM records from MySQL..." />
      ) : error ? (
        <ErrorState title="CRM Unavailable" description={error} />
      ) : activeTab === 'enquiries' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label="Total Enquiries" value={stats.totalEnq} sublabel="Incl. Sales Support" />
            <KpiCard label="New" value={stats.newEnq} sublabel="Awaiting review" />
            <KpiCard label="Under Review" value={stats.underReview} sublabel="In progress" />
            <KpiCard label="Approved" value={stats.approvedEnq} sublabel="Linked to Customers" />
          </div>

          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'new', label: 'New' },
                  { id: 'under_review', label: 'Under Review' },
                  { id: 'approved', label: 'Approved' },
                  { id: 'rejected', label: 'Rejected' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setEnqStatusFilter(st.id);
                      enqPager.setPage(1);
                    }}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      enqStatusFilter === st.id
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={enqSearch}
                    onChange={(e) => {
                      setEnqSearch(e.target.value);
                      enqPager.setPage(1);
                    }}
                    placeholder="Search Enquiry ID, customer, mobile, email, location..."
                    className="pl-9"
                  />
                </div>
                <Select
                  value={enqSourceFilter}
                  onChange={(e) => {
                    setEnqSourceFilter(e.target.value);
                    enqPager.setPage(1);
                  }}
                  className="sm:w-48"
                >
                  <option value="all">All Sources</option>
                  {Object.entries(SOURCE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {enqPager.paginatedItems.length === 0 ? (
                <EmptyState
                  title="No enquiries found"
                  description="Click Add Enquiry to record a new customer or Sales Support enquiry."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2.5 pr-3">Enquiry ID</th>
                        <th className="py-2.5 pr-3">Customer</th>
                        <th className="py-2.5 pr-3">Interested Property</th>
                        <th className="py-2.5 pr-3">Type / Purpose</th>
                        <th className="py-2.5 pr-3">Budget (₹)</th>
                        <th className="py-2.5 pr-3">Source</th>
                        <th className="py-2.5 pr-3">Date</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {enqPager.paginatedItems.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/40">
                          <td className="py-3 pr-3 font-mono text-xs font-semibold text-primary">
                            {item.reference_number}
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            <p className="font-semibold text-foreground">{item.customer_name}</p>
                            <p className="text-muted-foreground">{item.mobile_number}</p>
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            {item.interested_listing_title || item.preferred_location || 'Manual requirement'}
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            <Badge variant="outline">{item.property_type || 'General'}</Badge>{' '}
                            <span className="capitalize text-muted-foreground">{item.property_purpose}</span>
                          </td>
                          <td className="py-3 pr-3 text-xs font-semibold tabular-nums">
                            {item.budget_inr ? formatCurrency(item.budget_inr) : '—'}
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            <Badge variant={item.enquiry_source === 'sales_support' ? 'default' : 'muted'}>
                              {SOURCE_LABELS[item.enquiry_source] ?? item.enquiry_source}
                            </Badge>
                          </td>
                          <td className="py-3 pr-3 text-xs text-muted-foreground">
                            {item.enquiry_date ? formatDate(item.enquiry_date) : formatDate(item.created_at)}
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge
                              label={item.status.replace(/_/g, ' ')}
                              tone={STATUS_TONE[item.status] ?? 'neutral'}
                            />
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedEnq(item);
                                  setReviewNote('');
                                }}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Review
                              </Button>
                              {canManage && item.status !== 'approved' && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => openEditEnquiry(item)}
                                  aria-label="Edit enquiry"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Pagination
                page={enqPager.page}
                totalPages={enqPager.totalPages}
                totalItems={enqPager.totalItems}
                pageSize={enqPager.pageSize}
                onPageChange={enqPager.setPage}
              />
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <KpiCard label="Total Customers" value={stats.totalCust} sublabel="Approved & existing" icon={<UserCheck className="h-4 w-4" />} />
            <KpiCard label="Active Customers" value={customers.filter((c) => c.status === 'active').length} sublabel="Ready for booking/rentals" />
            <KpiCard label="VIP Customers" value={customers.filter((c) => c.status === 'vip').length} sublabel="Priority accounts" />
          </div>

          <Card>
            <CardHeader className="space-y-3">
              <div>
                <CardTitle>Customer Management</CardTitle>
                <CardDescription>Approved customers and existing customer records linked to their original enquiries.</CardDescription>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={custSearch}
                    onChange={(e) => {
                      setCustSearch(e.target.value);
                      custPager.setPage(1);
                    }}
                    placeholder="Search Customer ID, name, mobile, email..."
                    className="pl-9"
                  />
                </div>
                <Select
                  value={custStatusFilter}
                  onChange={(e) => {
                    setCustStatusFilter(e.target.value);
                    custPager.setPage(1);
                  }}
                  className="sm:w-44"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="vip">VIP</option>
                  <option value="inactive">Inactive</option>
                  <option value="blocked">Blocked</option>
                </Select>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {custPager.paginatedItems.length === 0 ? (
                <EmptyState
                  title="No customers yet"
                  description="Approve an enquiry in Enquiry Management to automatically create or link a customer record."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2.5 pr-3">Customer ID</th>
                        <th className="py-2.5 pr-3">Name</th>
                        <th className="py-2.5 pr-3">Mobile / Email</th>
                        <th className="py-2.5 pr-3">Linked Enquiries</th>
                        <th className="py-2.5 pr-3">Created</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {custPager.paginatedItems.map((c) => (
                        <tr key={c.id} className="hover:bg-muted/40">
                          <td className="py-3 pr-3 font-mono text-xs font-semibold text-primary">
                            {c.customer_code}
                          </td>
                          <td className="py-3 pr-3 font-semibold text-foreground">{c.full_name}</td>
                          <td className="py-3 pr-3 text-xs">
                            <p>{c.phone || '—'}</p>
                            <p className="text-muted-foreground">{c.email}</p>
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            <Badge variant="outline">{c.linked_enquiries_count ?? 0} linked</Badge>
                          </td>
                          <td className="py-3 pr-3 text-xs text-muted-foreground">{formatDate(c.created_at)}</td>
                          <td className="py-3 pr-3">
                            <StatusBadge label={c.status} tone={STATUS_TONE[c.status] ?? 'neutral'} />
                          </td>
                          <td className="py-3 text-right">
                            <Button size="sm" variant="outline" onClick={() => openCustomerDetail(c)}>
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Pagination
                page={custPager.page}
                totalPages={custPager.totalPages}
                totalItems={custPager.totalItems}
                pageSize={custPager.pageSize}
                onPageChange={custPager.setPage}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add / Edit Enquiry Modal */}
      <Modal
        open={enqFormOpen}
        onClose={() => setEnqFormOpen(false)}
        title={editingEnq ? `Edit Enquiry — ${editingEnq.reference_number}` : 'Add Customer Enquiry'}
        description="Select a Division 01 property or enter manual requirements. Sales Support requests use source 'Sales Support'."
      >
        <form onSubmit={handleSaveEnquiry} className="max-h-[75vh] space-y-3 overflow-y-auto pr-1 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-secondary">Customer Information</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Customer Name *</Label>
              <Input value={eName} onChange={(e) => setEName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Mobile Number *</Label>
              <Input value={ePhone} onChange={(e) => setEPhone(e.target.value)} placeholder="+91 98765 43210" required />
            </div>
            <div className="space-y-1">
              <Label>Email Address</Label>
              <Input type="email" value={eEmail} onChange={(e) => setEEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Preferred Contact Method</Label>
              <Select value={eContact} onChange={(e) => setEContact(e.target.value)}>
                <option value="phone">Phone</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="in_person">In Person</option>
              </Select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Address</Label>
              <Input value={eAddress} onChange={(e) => setEAddress(e.target.value)} />
            </div>
          </div>

          <p className="pt-2 text-[11px] font-semibold uppercase tracking-wide text-secondary">Property Information</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>Interested Property (Optional — Division 01)</Label>
              <Select value={eListingId} onChange={(e) => setEListingId(e.target.value)}>
                <option value="">Manual requirement / unspecified property</option>
                {listings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.reference_number} — {l.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Property Type</Label>
              <Input value={ePropType} onChange={(e) => setEPropType(e.target.value)} placeholder="Plot, Land, Residential, Commercial..." />
            </div>
            <div className="space-y-1">
              <Label>Purpose</Label>
              <Select value={ePurpose} onChange={(e) => setEPurpose(e.target.value as 'buying' | 'renting')}>
                <option value="buying">Buying</option>
                <option value="renting">Renting</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Preferred Location</Label>
              <Input value={eLocation} onChange={(e) => setELocation(e.target.value)} placeholder="e.g. Kochi, Kerala" />
            </div>
            <div className="space-y-1">
              <Label>Budget (₹)</Label>
              <Input type="number" min={0} value={eBudget} onChange={(e) => setEBudget(e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Property Requirements</Label>
              <Textarea rows={2} value={eReqs} onChange={(e) => setEReqs(e.target.value)} />
            </div>
          </div>

          <p className="pt-2 text-[11px] font-semibold uppercase tracking-wide text-secondary">Enquiry Information</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Enquiry Date</Label>
              <Input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Enquiry Source</Label>
              <Select value={eSource} onChange={(e) => setESource(e.target.value)}>
                {Object.entries(SOURCE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Subject</Label>
              <Input value={eSubject} onChange={(e) => setESubject(e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Internal Remarks</Label>
              <Textarea rows={2} value={eRemarks} onChange={(e) => setERemarks(e.target.value)} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEnqFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingEnq ? 'Save Changes' : 'Save Enquiry'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Enquiry Review / Approval / Rejection Modal */}
      <Modal
        open={Boolean(selectedEnq)}
        onClose={() => setSelectedEnq(null)}
        title={selectedEnq ? `${selectedEnq.reference_number} — ${selectedEnq.customer_name}` : 'Enquiry Details'}
        description="Approve to automatically create or link a Customer record. Reject requires a reason and creates no customer."
      >
        {selectedEnq && (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={selectedEnq.status.replace(/_/g, ' ')} tone={STATUS_TONE[selectedEnq.status] ?? 'neutral'} />
              <Badge variant="outline">{SOURCE_LABELS[selectedEnq.enquiry_source] ?? selectedEnq.enquiry_source}</Badge>
              {selectedEnq.customer_code && (
                <Badge variant="default">Linked Customer: {selectedEnq.customer_code}</Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <div><p className="text-muted-foreground">Mobile</p><p className="font-medium">{selectedEnq.mobile_number}</p></div>
              <div><p className="text-muted-foreground">Email</p><p className="font-medium">{selectedEnq.email || '—'}</p></div>
              <div><p className="text-muted-foreground">Property</p><p className="font-medium">{selectedEnq.interested_listing_title || selectedEnq.preferred_location || 'Manual'}</p></div>
              <div><p className="text-muted-foreground">Budget</p><p className="font-semibold text-primary">{selectedEnq.budget_inr ? formatCurrency(selectedEnq.budget_inr) : '—'}</p></div>
              <div className="col-span-2"><p className="text-muted-foreground">Requirements</p><p>{selectedEnq.property_requirements || '—'}</p></div>
            </div>

            {selectedEnq.rejection_reason && (
              <div className="rounded-md border border-[#FECACA] bg-destructive-soft p-3 text-xs text-destructive">
                <strong>Rejection Reason:</strong> {selectedEnq.rejection_reason}
              </div>
            )}

            {canApprove && selectedEnq.status !== 'approved' && (
              <div className="space-y-2 rounded-lg border border-border p-3">
                <Label className="text-xs font-semibold">Review Decision Notes / Rejection Reason</Label>
                <Textarea
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional note for approval, required reason for rejection..."
                  className="text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={actionBusy} onClick={() => void handleReviewEnquiry('under_review')}>
                    Mark Under Review
                  </Button>
                  <Button size="sm" disabled={actionBusy} onClick={() => void handleReviewEnquiry('approve')}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve &amp; Transfer to Customers
                  </Button>
                  <Button size="sm" variant="destructive" disabled={actionBusy} onClick={() => void handleReviewEnquiry('reject')}>
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <History className="h-4 w-4" />
                Enquiry Status History
              </p>
              {selectedEnq.status_history?.length === 0 ? (
                <p className="text-xs text-muted-foreground">No status updates recorded.</p>
              ) : (
                selectedEnq.status_history.map((h) => (
                  <div key={h.id} className="rounded border border-border bg-background p-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {h.previous_status ? `${h.previous_status} → ` : ''}{h.new_status}
                      </span>
                      <span className="text-muted-foreground">{formatDate(h.created_at)}</span>
                    </div>
                    <p className="text-muted-foreground">By {h.changed_by_email || 'System'}</p>
                    {h.reason && <p className="mt-0.5">{h.reason}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Customer Detail & Edit Modal */}
      <Modal
        open={Boolean(selectedCust)}
        onClose={() => setSelectedCust(null)}
        title={selectedCust ? `${selectedCust.customer_code} — ${selectedCust.full_name}` : 'Customer Details'}
        description="Approved customer record and linked enquiry history."
      >
        {selectedCust && (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <div><p className="text-muted-foreground">Customer ID</p><p className="font-mono font-semibold text-primary">{selectedCust.customer_code}</p></div>
              <div><p className="text-muted-foreground">Mobile</p><p className="font-medium">{selectedCust.phone || '—'}</p></div>
              <div><p className="text-muted-foreground">Email</p><p className="font-medium">{selectedCust.email}</p></div>
              <div><p className="text-muted-foreground">Created</p><p>{formatDate(selectedCust.created_at)}</p></div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-secondary">
                Linked Approved Enquiries ({selectedCust.approved_enquiries?.length ?? 0})
              </p>
              {!selectedCust.approved_enquiries || selectedCust.approved_enquiries.length === 0 ? (
                <p className="text-xs text-muted-foreground">No linked approved enquiries.</p>
              ) : (
                selectedCust.approved_enquiries.map((e) => (
                  <div key={e.id} className="rounded-lg border border-border p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-primary">{e.reference_number}</span>
                      <Badge variant="outline">{SOURCE_LABELS[e.enquiry_source] ?? e.enquiry_source}</Badge>
                    </div>
                    <p className="mt-1 font-medium">
                      {e.interested_listing_title || e.preferred_location || e.property_type || 'Property enquiry'}
                    </p>
                    <p className="text-muted-foreground">
                      Purpose: {e.property_purpose} • Budget: {e.budget_inr ? formatCurrency(e.budget_inr) : '—'}
                    </p>
                    {e.property_requirements && <p className="mt-1">{e.property_requirements}</p>}
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Approved by {e.reviewed_by_email || 'Staff'} {e.reviewed_at ? `on ${formatDate(e.reviewed_at)}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>

            {canManage && (
              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="text-xs font-semibold">Update Customer Details</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Status</Label>
                    <Select value={custEditStatus} onChange={(e) => setCustEditStatus(e.target.value as CustomerRecord['status'])}>
                      <option value="active">Active</option>
                      <option value="vip">VIP</option>
                      <option value="inactive">Inactive</option>
                      <option value="blocked">Blocked</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Address</Label>
                    <Input value={custEditAddress} onChange={(e) => setCustEditAddress(e.target.value)} />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Notes</Label>
                    <Textarea rows={2} value={custEditNotes} onChange={(e) => setCustEditNotes(e.target.value)} />
                  </div>
                </div>
                <Button size="sm" disabled={actionBusy} onClick={() => void handleSaveCustomer()}>
                  Save Customer
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DivisionShell>
  );
}
