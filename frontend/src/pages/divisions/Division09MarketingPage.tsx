import { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Trash2,
  Video,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DivisionShell } from '@/components/divisions/DivisionShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { useNotifications } from '@/hooks/useNotifications';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { formatCurrency } from '@/utils/format';

type MarketingTab = 'campaigns' | 'enquiries';

interface CampaignRow {
  id: number;
  campaign_code: string;
  name: string;
  campaign_type: 'campaign' | 'advertisement';
  category: string;
  description: string;
  channel: string;
  linked_listing: number | null;
  linked_listing_title?: string;
  linked_listing_reference?: string;
  start_date: string;
  end_date: string | null;
  status: string;
  planned_budget: string;
  payable_amount: string;
  paid_amount: string;
  vendor_name: string;
  payment_status: 'not_paid' | 'partially_paid' | 'paid';
  payment_due_date: string | null;
  remarks: string;
  ad_text: string;
  promo_image?: string | null;
  banner_image?: string | null;
  promo_video?: string | null;
  enquiries_count: number;
  finance_expense_reference?: string;
}

interface MarketingEnquiryRow {
  id: number;
  reference_number: string;
  customer_name: string;
  mobile_number: string;
  email: string;
  campaign_code: string;
  property_type: string;
  preferred_location: string;
  budget_inr: string | null;
  subject: string;
  description: string;
  enquiry_date: string;
  status: string;
}

interface ListingOption {
  id: number;
  label: string;
}

const CATEGORIES = [
  { value: 'property_sale', label: 'Property Sale Campaign' },
  { value: 'property_rental', label: 'Property Rental Campaign' },
  { value: 'general_company_ad', label: 'General Company Advertisement' },
  { value: 'social_media_ad', label: 'Social Media Advertisement' },
  { value: 'digital_marketing', label: 'Digital Marketing Campaign' },
  { value: 'property_promotion', label: 'Property Promotion' },
  { value: 'other', label: 'Other' },
];

const CHANNELS = [
  { value: 'social_media', label: 'Social Media' },
  { value: 'website', label: 'Website' },
  { value: 'online_advertising', label: 'Online Advertising' },
  { value: 'newspaper', label: 'Newspaper' },
  { value: 'other', label: 'Other' },
];

const CAMPAIGN_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function humanize(val: string): string {
  return (val || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function statusTone(s: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (s === 'active' || s === 'completed' || s === 'paid' || s === 'approved') return 'success';
  if (s === 'scheduled' || s === 'partially_paid' || s === 'under_review') return 'warning';
  if (s === 'cancelled' || s === 'rejected') return 'danger';
  if (s === 'new') return 'info';
  return 'neutral';
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

const emptyCampaignForm = {
  name: '',
  campaign_type: 'campaign',
  category: 'property_promotion',
  description: '',
  linked_listing: '',
  channel: 'social_media',
  start_date: todayISO(),
  end_date: '',
  status: 'draft',
  planned_budget: '',
  payable_amount: '',
  paid_amount: '',
  vendor_name: '',
  payment_status: 'not_paid',
  payment_due_date: '',
  remarks: '',
  ad_text: '',
};

const emptyEnquiryForm = {
  customer_name: '',
  mobile_number: '',
  email: '',
  campaign_code: '',
  property_type: '',
  preferred_location: '',
  budget_inr: '',
  subject: '',
  description: '',
};

export function Division09MarketingPage() {
  const { notify } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('subsection') === 'enquiries' ? 'enquiries' : 'campaigns';
  const [activeTab, setActiveTab] = useState<MarketingTab>(initialTab);

  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [enquiries, setEnquiries] = useState<MarketingEnquiryRow[]>([]);
  const [listings, setListings] = useState<ListingOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // Campaign Modal
  const [campModalOpen, setCampModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [campForm, setCampForm] = useState({ ...emptyCampaignForm });
  const [promoImage, setPromoImage] = useState<File | null>(null);
  const [bannerImage, setBannerImage] = useState<File | null>(null);
  const [promoVideo, setPromoVideo] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  // Enquiry Modal
  const [enqModalOpen, setEnqModalOpen] = useState(false);
  const [enqForm, setEnqForm] = useState({ ...emptyEnquiryForm });

  const loadListings = useCallback(async () => {
    const res = await platformApi.marketplace.listPublicProperties().catch(() => ({ results: [] }));
    const arr = Array.isArray(res) ? res : res?.results ?? [];
    setListings(
      arr.map((l: { id: number; title?: string; reference_number?: string }) => ({
        id: l.id,
        label: `${l.reference_number ? `${l.reference_number} — ` : ''}${l.title || `Property #${l.id}`}`,
      }))
    );
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cParams: Record<string, string> = {};
      if (search.trim() && activeTab === 'campaigns') cParams.search = search.trim();
      if (statusFilter && activeTab === 'campaigns') cParams.status = statusFilter;
      if (typeFilter && activeTab === 'campaigns') cParams.campaign_type = typeFilter;

      const eParams: Record<string, string> = {};
      if (search.trim() && activeTab === 'enquiries') eParams.search = search.trim();
      if (statusFilter && activeTab === 'enquiries') eParams.status = statusFilter;

      const [cRes, eRes] = await Promise.all([
        platformApi.marketing.listCampaigns(cParams),
        platformApi.marketing.listEnquiries(eParams),
      ]);
      setCampaigns(Array.isArray(cRes) ? cRes : cRes?.results ?? []);
      setEnquiries(Array.isArray(eRes) ? eRes : eRes?.results ?? []);
    } catch (err) {
      setError((err as ApiError).message || 'Unable to load Marketing data from backend.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, statusFilter, typeFilter]);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openAddCampaign = () => {
    setEditingId(null);
    setCampForm({ ...emptyCampaignForm, start_date: todayISO() });
    setPromoImage(null);
    setBannerImage(null);
    setPromoVideo(null);
    setCampModalOpen(true);
  };

  const openEditCampaign = (row: CampaignRow) => {
    setEditingId(row.id);
    setCampForm({
      name: row.name || '',
      campaign_type: row.campaign_type || 'campaign',
      category: row.category || 'property_promotion',
      description: row.description || '',
      linked_listing: row.linked_listing ? String(row.linked_listing) : '',
      channel: row.channel || 'social_media',
      start_date: row.start_date || todayISO(),
      end_date: row.end_date || '',
      status: row.status || 'draft',
      planned_budget: row.planned_budget || '',
      payable_amount: row.payable_amount || '',
      paid_amount: row.paid_amount || '',
      vendor_name: row.vendor_name || '',
      payment_status: row.payment_status || 'not_paid',
      payment_due_date: row.payment_due_date || '',
      remarks: row.remarks || '',
      ad_text: row.ad_text || '',
    });
    setPromoImage(null);
    setBannerImage(null);
    setPromoVideo(null);
    setCampModalOpen(true);
  };

  const handleSaveCampaign = async () => {
    if (!campForm.name.trim() || !campForm.start_date) {
      notify('Validation Error', 'Campaign Title and Start Date are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', campForm.name.trim());
      fd.append('campaign_type', campForm.campaign_type);
      fd.append('category', campForm.category);
      fd.append('description', campForm.description.trim());
      if (campForm.linked_listing) fd.append('linked_listing', campForm.linked_listing);
      fd.append('channel', campForm.channel);
      fd.append('start_date', campForm.start_date);
      if (campForm.end_date) fd.append('end_date', campForm.end_date);
      fd.append('status', campForm.status);
      fd.append('planned_budget', campForm.planned_budget || '0.00');
      fd.append('payable_amount', campForm.payable_amount || '0.00');
      fd.append('paid_amount', campForm.payment_status === 'partially_paid' ? campForm.paid_amount || '0.00' : '0.00');
      fd.append('vendor_name', campForm.vendor_name.trim());
      fd.append('payment_status', campForm.payment_status);
      if (campForm.payment_due_date) fd.append('payment_due_date', campForm.payment_due_date);
      fd.append('remarks', campForm.remarks.trim());
      fd.append('ad_text', campForm.ad_text.trim());
      if (promoImage) fd.append('promo_image', promoImage);
      if (bannerImage) fd.append('banner_image', bannerImage);
      if (promoVideo) fd.append('promo_video', promoVideo);

      if (editingId) {
        await platformApi.marketing.updateCampaign(editingId, fd);
        notify('Campaign Updated', 'Saved and synced with Finance (if payable amount > ₹0).', 'success');
      } else {
        await platformApi.marketing.createCampaign(fd);
        notify('Campaign Created', 'Saved and synced with Finance (if payable amount > ₹0).', 'success');
      }
      setCampModalOpen(false);
      void loadData();
    } catch (err) {
      notify('Save Failed', (err as ApiError).message || 'Could not save campaign.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCampaign = async (id: number) => {
    if (!window.confirm('Archive this campaign/advertisement?')) return;
    try {
      await platformApi.marketing.deleteCampaign(id);
      notify('Campaign Archived', 'Campaign removed from active list.', 'success');
      void loadData();
    } catch (err) {
      notify('Delete Failed', (err as ApiError).message || 'Could not delete campaign.', 'error');
    }
  };

  const handleSaveEnquiry = async () => {
    if (!enqForm.customer_name.trim() || !enqForm.mobile_number.trim()) {
      notify('Validation Error', 'Customer Name and Mobile Number are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await platformApi.marketing.createEnquiry({
        customer_name: enqForm.customer_name.trim(),
        mobile_number: enqForm.mobile_number.trim(),
        email: enqForm.email.trim(),
        campaign_code: enqForm.campaign_code.trim(),
        property_type: enqForm.property_type.trim(),
        preferred_location: enqForm.preferred_location.trim(),
        budget_inr: enqForm.budget_inr || null,
        subject: enqForm.subject.trim() || 'Marketing Campaign Enquiry',
        description: enqForm.description.trim(),
        enquiry_date: todayISO(),
      });
      notify('Enquiry Created', 'Added directly to Division 03 CRM Enquiry Management.', 'success');
      setEnqModalOpen(false);
      setEnqForm({ ...emptyEnquiryForm });
      void loadData();
    } catch (err) {
      notify('Save Failed', (err as ApiError).message || 'Could not save enquiry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DivisionShell
      divisionNumber="06"
      title="Marketing & Advertisements"
      description="Simplified two-section module: Campaigns & Advertisements (content uploads & vendor payments synced to Finance) and Enquiries (synced directly with CRM)."
      scopeLabel="CRM & Finance Connected"
      tabs={[
        { id: 'campaigns', label: 'Campaigns & Advertisements', count: campaigns.length },
        { id: 'enquiries', label: 'Enquiries', count: enquiries.length },
      ]}
      activeTab={activeTab}
      onTabChange={(id) => {
        const next = id as MarketingTab;
        setActiveTab(next);
        setSearch('');
        setStatusFilter('');
        setTypeFilter('');
        setSearchParams({ subsection: next });
      }}
      headerActions={
        activeTab === 'campaigns' ? (
          <Button size="sm" onClick={openAddCampaign}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Create Campaign / Ad
          </Button>
        ) : (
          <Button size="sm" onClick={() => setEnqModalOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Enquiry
          </Button>
        )
      }
    >
      {error && <ErrorState title="Marketing API Error" description={error} />}
      {loading ? <LoadingIndicator label="Loading Marketing records from MySQL..." /> : null}

      {/* SECTION 1: CAMPAIGNS & ADVERTISEMENTS */}
      {!loading && activeTab === 'campaigns' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search campaign ID, title, vendor..."
                    className="pl-8"
                  />
                </div>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Types</option>
                  <option value="campaign">Campaign</option>
                  <option value="advertisement">Advertisement</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Statuses</option>
                  {CAMPAIGN_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Megaphone className="h-4 w-4 text-primary" />
                Campaigns & Advertisements
              </CardTitle>
              <CardDescription>
                Payable vendor amounts automatically sync to Division 05 Finance (Company Expenses & Payments) without duplicates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {campaigns.length === 0 ? (
                <EmptyState
                  title="No Campaigns or Advertisements Yet"
                  description="Click 'Create Campaign / Ad' to launch a property campaign with promotional uploads and INR budget tracking."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Campaign ID</th>
                        <th className="py-2 pr-3">Title & Category</th>
                        <th className="py-2 pr-3">Type / Channel</th>
                        <th className="py-2 pr-3">Schedule</th>
                        <th className="py-2 pr-3 text-right">Budget / Payable</th>
                        <th className="py-2 pr-3">Payment / Finance</th>
                        <th className="py-2 pr-3">Media</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {campaigns.map((row) => (
                        <tr key={row.id} className="hover:bg-muted/40">
                          <td className="py-2.5 pr-3 font-mono text-xs">{row.campaign_code}</td>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium">{row.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {humanize(row.category)}
                              {row.linked_listing_title ? ` • ${row.linked_listing_title}` : ''}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3 text-xs">
                            <p className="capitalize">{row.campaign_type}</p>
                            <p className="text-muted-foreground">{humanize(row.channel)}</p>
                          </td>
                          <td className="py-2.5 pr-3 text-xs">
                            {row.start_date}
                            {row.end_date ? ` → ${row.end_date}` : ''}
                          </td>
                          <td className="py-2.5 pr-3 text-right text-xs">
                            <p className="font-semibold">{formatCurrency(row.planned_budget)}</p>
                            <p className="text-muted-foreground">
                              Payable: {formatCurrency(row.payable_amount)}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3 text-xs">
                            <StatusBadge label={humanize(row.payment_status)} tone={statusTone(row.payment_status)} />
                            {row.finance_expense_reference && (
                              <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                                {row.finance_expense_reference}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              {row.promo_image && (
                                <a href={row.promo_image} target="_blank" rel="noreferrer" title="Promo Image">
                                  <ImageIcon className="h-3.5 w-3.5 text-primary" />
                                </a>
                              )}
                              {row.banner_image && (
                                <a href={row.banner_image} target="_blank" rel="noreferrer" title="Banner">
                                  <FileText className="h-3.5 w-3.5 text-primary" />
                                </a>
                              )}
                              {row.promo_video && (
                                <a href={row.promo_video} target="_blank" rel="noreferrer" title="Video">
                                  <Video className="h-3.5 w-3.5 text-primary" />
                                </a>
                              )}
                              {!row.promo_image && !row.banner_image && !row.promo_video && <span className="text-xs">—</span>}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <StatusBadge label={humanize(row.status)} tone={statusTone(row.status)} />
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex gap-1">
                              <Button size="icon" variant="ghost" onClick={() => openEditCampaign(row)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" onClick={() => void handleDeleteCampaign(row.id)}>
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

      {/* SECTION 2: ENQUIRIES (CRM-INTEGRATED) */}
      {!loading && activeTab === 'enquiries' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search enquiry ID, customer, phone, campaign code..."
                    className="pl-8"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All CRM Statuses</option>
                  <option value="new">New</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Marketing Enquiries (Synced to CRM)</CardTitle>
              <CardDescription>
                Every enquiry here is stored directly in Division 03 CRM Enquiry Management with source &ldquo;Marketing Campaign&rdquo;.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {enquiries.length === 0 ? (
                <EmptyState
                  title="No Marketing Enquiries Yet"
                  description="Click 'Add Enquiry' to capture a campaign enquiry directly into CRM."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3">Enquiry ID</th>
                        <th className="py-2 pr-3">Customer</th>
                        <th className="py-2 pr-3">Campaign</th>
                        <th className="py-2 pr-3">Interest / Budget</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2">CRM Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {enquiries.map((e) => (
                        <tr key={e.id} className="hover:bg-muted/40">
                          <td className="py-2.5 pr-3 font-mono text-xs">{e.reference_number}</td>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium">{e.customer_name}</p>
                            <p className="text-xs text-muted-foreground">{e.mobile_number}{e.email ? ` • ${e.email}` : ''}</p>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-xs">{e.campaign_code || '—'}</td>
                          <td className="py-2.5 pr-3 text-xs">
                            <p>{e.subject || e.property_type || '—'}</p>
                            <p className="text-muted-foreground">
                              {e.preferred_location ? `${e.preferred_location} • ` : ''}
                              {e.budget_inr ? formatCurrency(e.budget_inr) : ''}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3 text-xs">{e.enquiry_date}</td>
                          <td className="py-2.5">
                            <StatusBadge label={humanize(e.status)} tone={statusTone(e.status)} />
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

      {/* Create / Edit Campaign or Advertisement Modal */}
      <Modal
        open={campModalOpen}
        onClose={() => setCampModalOpen(false)}
        title={editingId ? 'Edit Campaign / Advertisement' : 'Create Campaign / Advertisement'}
        description="Manage basic details, schedule, INR budget & vendor payments (synced to Finance), and promotional uploads in one place."
      >
        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          {/* Basic Details */}
          <div className="space-y-3">
            <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Basic Details
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Campaign / Advertisement Title *</Label>
                <Input
                  value={campForm.name}
                  onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                  placeholder="e.g., Monsoon Villa Promotion"
                />
              </div>
              <div>
                <Label>Category *</Label>
                <select
                  value={campForm.category}
                  onChange={(e) => setCampForm({ ...campForm, category: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Campaign Type *</Label>
                <select
                  value={campForm.campaign_type}
                  onChange={(e) => setCampForm({ ...campForm, campaign_type: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="campaign">Campaign</option>
                  <option value="advertisement">Advertisement</option>
                </select>
              </div>
              <div>
                <Label>Platform / Channel *</Label>
                <select
                  value={campForm.channel}
                  onChange={(e) => setCampForm({ ...campForm, channel: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {CHANNELS.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Related Approved Property</Label>
                <select
                  value={campForm.linked_listing}
                  onChange={(e) => setCampForm({ ...campForm, linked_listing: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">General / None</option>
                  {listings.map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <Label>Campaign Description</Label>
                <Input
                  value={campForm.description}
                  onChange={(e) => setCampForm({ ...campForm, description: e.target.value })}
                  placeholder="Objectives and details"
                />
              </div>
            </div>
          </div>

          {/* Schedule */}
          <div className="space-y-3">
            <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Campaign Schedule
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label>Start Date *</Label>
                <Input
                  type="date"
                  value={campForm.start_date}
                  onChange={(e) => setCampForm({ ...campForm, start_date: e.target.value })}
                />
              </div>
              <div>
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={campForm.end_date}
                  onChange={(e) => setCampForm({ ...campForm, end_date: e.target.value })}
                />
              </div>
              <div>
                <Label>Campaign Status *</Label>
                <select
                  value={campForm.status}
                  onChange={(e) => setCampForm({ ...campForm, status: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {CAMPAIGN_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Budget & Payment (Synced to Finance) */}
          <div className="space-y-3">
            <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Budget & Payment Details (INR • Synced to Finance)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Estimated Campaign Budget (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={campForm.planned_budget}
                  onChange={(e) => setCampForm({ ...campForm, planned_budget: e.target.value })}
                />
              </div>
              <div>
                <Label>Amount Payable to Service Provider (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={campForm.payable_amount}
                  onChange={(e) => setCampForm({ ...campForm, payable_amount: e.target.value })}
                />
              </div>
              <div>
                <Label>Vendor / Service Provider Name</Label>
                <Input
                  value={campForm.vendor_name}
                  onChange={(e) => setCampForm({ ...campForm, vendor_name: e.target.value })}
                  placeholder="e.g., PixelCraft Agency"
                />
              </div>
              <div>
                <Label>Payment Status</Label>
                <select
                  value={campForm.payment_status}
                  onChange={(e) => setCampForm({ ...campForm, payment_status: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="not_paid">Not Paid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
              {campForm.payment_status === 'partially_paid' && (
                <div>
                  <Label>Paid Amount (₹)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={campForm.paid_amount}
                    onChange={(e) => setCampForm({ ...campForm, paid_amount: e.target.value })}
                  />
                </div>
              )}
              <div>
                <Label>Payment Due Date (Optional)</Label>
                <Input
                  type="date"
                  value={campForm.payment_due_date}
                  onChange={(e) => setCampForm({ ...campForm, payment_due_date: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Additional Remarks</Label>
                <Input
                  value={campForm.remarks}
                  onChange={(e) => setCampForm({ ...campForm, remarks: e.target.value })}
                  placeholder="Notes on campaign or payment"
                />
              </div>
            </div>
          </div>

          {/* Promotional Content */}
          <div className="space-y-3">
            <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Promotional Content
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Advertisement Text / Captions</Label>
                <Input
                  value={campForm.ad_text}
                  onChange={(e) => setCampForm({ ...campForm, ad_text: e.target.value })}
                  placeholder="Ad copy or caption text"
                />
              </div>
              <div>
                <Label>Promotional Image</Label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPromoImage(e.target.files?.[0] ?? null)}
                />
              </div>
              <div>
                <Label>Advertisement Banner</Label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setBannerImage(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Promotional Video (Optional)</Label>
                <Input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setPromoVideo(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setCampModalOpen(false)}>Cancel</Button>
          <Button disabled={saving} onClick={() => void handleSaveCampaign()}>
            {saving ? 'Saving...' : editingId ? 'Update Campaign' : 'Save Campaign'}
          </Button>
        </div>
      </Modal>

      {/* Add Marketing Enquiry Modal */}
      <Modal
        open={enqModalOpen}
        onClose={() => setEnqModalOpen(false)}
        title="Add Marketing Enquiry"
        description="Creates an enquiry directly inside Division 03 CRM Enquiry Management with source 'Marketing Campaign'."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Customer Name *</Label>
            <Input
              value={enqForm.customer_name}
              onChange={(e) => setEnqForm({ ...enqForm, customer_name: e.target.value })}
            />
          </div>
          <div>
            <Label>Mobile Number *</Label>
            <Input
              value={enqForm.mobile_number}
              onChange={(e) => setEnqForm({ ...enqForm, mobile_number: e.target.value })}
            />
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={enqForm.email}
              onChange={(e) => setEnqForm({ ...enqForm, email: e.target.value })}
            />
          </div>
          <div>
            <Label>Campaign Code</Label>
            <select
              value={enqForm.campaign_code}
              onChange={(e) => setEnqForm({ ...enqForm, campaign_code: e.target.value })}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">General / Unspecified</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.campaign_code}>
                  {c.campaign_code} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Property Type</Label>
            <Input
              value={enqForm.property_type}
              onChange={(e) => setEnqForm({ ...enqForm, property_type: e.target.value })}
              placeholder="e.g., Villa, Apartment"
            />
          </div>
          <div>
            <Label>Budget (₹)</Label>
            <Input
              type="number"
              step="0.01"
              value={enqForm.budget_inr}
              onChange={(e) => setEnqForm({ ...enqForm, budget_inr: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Preferred Location</Label>
            <Input
              value={enqForm.preferred_location}
              onChange={(e) => setEnqForm({ ...enqForm, preferred_location: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Subject</Label>
            <Input
              value={enqForm.subject}
              onChange={(e) => setEnqForm({ ...enqForm, subject: e.target.value })}
              placeholder="Marketing Campaign Enquiry"
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Description</Label>
            <Input
              value={enqForm.description}
              onChange={(e) => setEnqForm({ ...enqForm, description: e.target.value })}
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setEnqModalOpen(false)}>Cancel</Button>
          <Button disabled={saving} onClick={() => void handleSaveEnquiry()}>
            {saving ? 'Saving...' : 'Save Enquiry'}
          </Button>
        </div>
      </Modal>
    </DivisionShell>
  );
}
