import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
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
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { usePagination } from '@/hooks/usePagination';
import { apiClient } from '@/services/apiClient';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import type { StatusTone } from '@/types/common';
import { formatCurrency, formatDate } from '@/utils/format';

interface BackendCategory {
  id: number;
  name: string;
  slug: string;
  category_group: string;
}

interface BackendListingImage {
  id: number;
  image: string;
  caption: string;
  is_primary: boolean;
}

interface BackendListingDocument {
  id: number;
  document_type: string;
  title: string;
  file: string;
  verification_status: string;
}

interface BackendHistoryItem {
  id: number;
  previous_status: string;
  new_status: string;
  action: string;
  reason: string;
  performed_by_email: string;
  created_at: string;
}

interface BackendListing {
  id: number;
  reference_number: string;
  title: string;
  description: string;
  category: number;
  category_name: string;
  category_group: string;
  subtype: string;
  listing_purpose: 'sale' | 'rent' | 'lease';
  price: string;
  location: string;
  address: string;
  city: string;
  district: string;
  state: string;
  land_area: string | null;
  built_up_area: string | null;
  area_unit: string;
  bedrooms: number | null;
  bathrooms: number | null;
  ownership_info: string;
  listing_source: string;
  created_by_email: string;
  agent_name: string;
  agent_contact: string;
  agent_reference: string;
  verification_status: 'pending_verification' | 'verified' | 'needs_correction' | 'rejected';
  verified_by_email?: string;
  verified_at?: string | null;
  verification_notes: string;
  verification_checklist: Record<string, boolean>;
  approval_status: 'pending' | 'approved' | 'rejected' | 'correction_requested';
  listing_status: string;
  rejection_reason: string;
  is_featured: boolean;
  published_at: string | null;
  images: BackendListingImage[];
  documents: BackendListingDocument[];
  approval_history: BackendHistoryItem[];
  created_at: string;
}

interface BackendEnquiry {
  id: number;
  reference_number: string;
  listing_title: string;
  enquirer_name: string;
  enquirer_email: string;
  enquirer_phone: string;
  message: string;
  status: string;
  crm_lead_id: number | null;
  created_at: string;
}

type FilterBucket =
  | 'all'
  | 'pending_verification'
  | 'verified'
  | 'pending_approval'
  | 'approved_published'
  | 'rejected'
  | 'needs_correction'
  | 'suspended_expired';

const FILTER_BUCKETS: Array<{ id: FilterBucket; label: string }> = [
  { id: 'all', label: 'All Listings' },
  { id: 'pending_verification', label: 'Pending Verification' },
  { id: 'verified', label: 'Verified' },
  { id: 'pending_approval', label: 'Pending Approval' },
  { id: 'approved_published', label: 'Approved / Published' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'needs_correction', label: 'Needs Correction' },
  { id: 'suspended_expired', label: 'Suspended / Expired' },
];

const VERIFICATION_CHECKLIST_ITEMS = [
  { key: 'ownership_docs', label: 'Ownership documents' },
  { key: 'address_location', label: 'Property address and location' },
  { key: 'property_type', label: 'Property type & category' },
  { key: 'size_specs', label: 'Property size and specifications' },
  { key: 'owner_info', label: 'Owner information' },
  { key: 'agent_info', label: 'Agent information (if applicable)' },
  { key: 'property_images', label: 'Property images' },
  { key: 'duplicate_check', label: 'Duplicate property check' },
  { key: 'supporting_docs', label: 'Supporting documents' },
];

const STATUS_TONE: Record<string, StatusTone> = {
  verified: 'success',
  approved: 'success',
  published: 'success',
  pending_verification: 'warning',
  pending_approval: 'warning',
  pending: 'warning',
  needs_correction: 'info',
  correction_requested: 'info',
  rejected: 'danger',
  unpublished: 'neutral',
  expired: 'neutral',
  archived: 'neutral',
};

interface PublicListingCard {
  id: number;
  reference_number: string;
  title: string;
  description: string;
  category_name: string;
  listing_purpose: string;
  price: string;
  location: string;
  city: string;
  district: string;
  state: string;
  bedrooms: number | null;
  bathrooms: number | null;
  built_up_area: string | null;
  area_unit: string;
  images: Array<{ id: number; image: string; is_primary: boolean }>;
}

export function Division01MarketplacePage() {
  const { auth } = useAuth();
  const { notify } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();

  // Separate Pending Approvals tab removed; all moderation lives inside "listings"
  const rawSub = searchParams.get('subsection');
  const isCustomerPortal = auth.userCategory === 'customer_owner';
  const initialTab: 'listings' | 'enquiries' | 'available' =
    rawSub === 'enquiries' ? 'enquiries' : rawSub === 'listings' ? 'listings' : isCustomerPortal ? 'available' : 'listings';
  const [activeTab, setActiveTab] = useState<'listings' | 'enquiries' | 'available'>(initialTab);
  const [publicListings, setPublicListings] = useState<PublicListingCard[]>([]);

  const [listings, setListings] = useState<BackendListing[]>([]);
  const [categories, setCategories] = useState<BackendCategory[]>([]);
  const [enquiries, setEnquiries] = useState<BackendEnquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bucket, setBucket] = useState<FilterBucket>('all');
  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState<string>('all');

  // Role permissions (backend also enforces every check)
  const isAdminOrStaff =
    auth.userCategory === 'company_admin' || auth.userCategory === 'company_employee';
  const canVerifyAndApprove = isAdminOrStaff;
  const canCreate =
    auth.userCategory === 'company_admin' ||
    auth.userCategory === 'company_employee' ||
    auth.userCategory === 'independent_agent' ||
    auth.userCategory === 'customer_owner';

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BackendListing | null>(null);
  const [saving, setSaving] = useState(false);
  const [fTitle, setFTitle] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fCategory, setFCategory] = useState('');
  const [fPurpose, setFPurpose] = useState<'sale' | 'rent' | 'lease'>('sale');
  const [fPrice, setFPrice] = useState('');
  const [fLocation, setFLocation] = useState('');
  const [fCity, setFCity] = useState('');
  const [fDistrict, setFDistrict] = useState('');
  const [fState, setFState] = useState('Kerala');
  const [fArea, setFArea] = useState('');
  const [fBeds, setFBeds] = useState('');
  const [fBaths, setFBaths] = useState('');
  const [fOwnership, setFOwnership] = useState('');
  const [fAgentName, setFAgentName] = useState('');
  const [fAgentContact, setFAgentContact] = useState('');
  const [fAgentRef, setFAgentRef] = useState('');

  // Unified Details + Verification + Approval + Uploads Modal
  const [selected, setSelected] = useState<BackendListing | null>(null);
  const [verifyNotes, setVerifyNotes] = useState('');
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [reviewReason, setReviewReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('ownership_deed');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, listRes, enqRes, pubRes] = await Promise.all([
        apiClient.get('/marketplace/categories/').then((r) => r.data).catch(() => []),
        apiClient
          .get('/marketplace/properties/', { params: { scope: 'manage', page_size: 100 } })
          .then((r) => r.data),
        platformApi.marketplace.listEnquiries().catch(() => ({ results: [] })),
        // Customer-facing: ONLY verified + approved + published listings (public-safe serializer)
        apiClient
          .get('/marketplace/properties/', { params: { page_size: 100 } })
          .then((r) => r.data)
          .catch(() => ({ results: [] })),
      ]);
      setPublicListings(Array.isArray(pubRes) ? pubRes : pubRes?.results ?? []);

      const catRows: BackendCategory[] = Array.isArray(catRes) ? catRes : catRes?.results ?? [];
      const listRows: BackendListing[] = Array.isArray(listRes) ? listRes : listRes?.results ?? [];
      const enqRows: BackendEnquiry[] = Array.isArray(enqRes) ? enqRes : enqRes?.results ?? [];

      setCategories(catRows);
      setListings(listRows);
      setEnquiries(enqRows);
      if (selected) {
        const refreshed = listRows.find((l) => l.id === selected.id) ?? null;
        setSelected(refreshed);
      }
    } catch (err) {
      setError((err as ApiError)?.message || 'Unable to load property listings from backend.');
    } finally {
      setLoading(false);
    }
  }, [selected?.id]);

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      if (bucket === 'pending_verification' && item.verification_status !== 'pending_verification') return false;
      if (bucket === 'verified' && item.verification_status !== 'verified') return false;
      if (bucket === 'pending_approval' && item.approval_status !== 'pending') return false;
      if (
        bucket === 'approved_published' &&
        !(item.approval_status === 'approved' && ['approved', 'published'].includes(item.listing_status))
      ) {
        return false;
      }
      if (bucket === 'rejected' && item.approval_status !== 'rejected' && item.verification_status !== 'rejected') {
        return false;
      }
      if (
        bucket === 'needs_correction' &&
        item.verification_status !== 'needs_correction' &&
        item.approval_status !== 'correction_requested'
      ) {
        return false;
      }
      if (bucket === 'suspended_expired' && !['unpublished', 'expired', 'archived'].includes(item.listing_status)) {
        return false;
      }
      if (purposeFilter !== 'all' && item.listing_purpose !== purposeFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${item.reference_number} ${item.title} ${item.city} ${item.location} ${item.agent_name} ${item.ownership_info}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, bucket, purposeFilter, search]);

  const { page, pageSize, totalItems, totalPages, paginatedItems, setPage } = usePagination(
    filteredListings,
    8
  );

  const openCreateModal = () => {
    setEditing(null);
    setFTitle('');
    setFDesc('');
    setFCategory(categories[0] ? String(categories[0].id) : '');
    if (categories.length === 0) {
      void apiClient
        .get('/marketplace/categories/')
        .then((r) => {
          const rows: BackendCategory[] = Array.isArray(r.data) ? r.data : r.data?.results ?? [];
          setCategories(rows);
          if (rows[0]) setFCategory(String(rows[0].id));
        })
        .catch(() => {});
    }
    setFPurpose('sale');
    setFPrice('');
    setFLocation('');
    setFCity('');
    setFDistrict('');
    setFState('Kerala');
    setFArea('');
    setFBeds('');
    setFBaths('');
    setFOwnership('');
    setFAgentName(auth.userCategory === 'independent_agent' ? auth.userName ?? '' : '');
    setFAgentContact(auth.userCategory === 'independent_agent' ? auth.email ?? '' : '');
    setFAgentRef('');
    setFormOpen(true);
  };

  const openEditModal = (item: BackendListing) => {
    setEditing(item);
    setFTitle(item.title);
    setFDesc(item.description);
    setFCategory(String(item.category));
    setFPurpose(item.listing_purpose);
    setFPrice(String(item.price));
    setFLocation(item.location);
    setFCity(item.city);
    setFDistrict(item.district);
    setFState(item.state);
    setFArea(item.built_up_area ?? item.land_area ?? '');
    setFBeds(item.bedrooms ? String(item.bedrooms) : '');
    setFBaths(item.bathrooms ? String(item.bathrooms) : '');
    setFOwnership(item.ownership_info);
    setFAgentName(item.agent_name);
    setFAgentContact(item.agent_contact);
    setFAgentRef(item.agent_reference);
    setFormOpen(true);
  };

  const openDetailModal = (item: BackendListing) => {
    setSelected(item);
    setVerifyNotes(item.verification_notes || '');
    setChecklist(item.verification_checklist || {});
    setReviewReason('');
    setImgFile(null);
    setDocFile(null);
    setDocTitle('');
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim() || !fPrice || !fCity.trim() || !fCategory) {
      notify('Validation Error', 'Title, category, price, and city are required.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: fTitle.trim(),
        description: fDesc.trim() || fTitle.trim(),
        category: Number(fCategory),
        listing_purpose: fPurpose,
        price: fPrice,
        location: fLocation.trim() || `${fCity.trim()}, ${fState.trim()}`,
        city: fCity.trim(),
        district: fDistrict.trim(),
        state: fState.trim(),
        built_up_area: fArea ? fArea : null,
        bedrooms: fBeds ? Number(fBeds) : null,
        bathrooms: fBaths ? Number(fBaths) : null,
        ownership_info: fOwnership.trim(),
        agent_name: fAgentName.trim(),
        agent_contact: fAgentContact.trim(),
        agent_reference: fAgentRef.trim(),
      };
      if (editing) {
        await apiClient.patch(`/marketplace/properties/${editing.id}/`, payload);
        notify('Listing Updated', `"${fTitle.trim()}" has been updated.`, 'success');
      } else {
        await apiClient.post('/marketplace/properties/', payload);
        notify('Listing Submitted', `"${fTitle.trim()}" submitted for verification and approval.`, 'success');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      notify('Save Failed', (err as ApiError)?.message || 'Could not save listing.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (statusValue: 'verified' | 'needs_correction' | 'rejected') => {
    if (!selected) return;
    if ((statusValue === 'rejected' || statusValue === 'needs_correction') && !verifyNotes.trim()) {
      notify('Notes Required', 'Please provide verification notes or a reason.', 'warning');
      return;
    }
    setActionBusy(true);
    try {
      const res = await platformApi.marketplace.verifyListing(selected.id, {
        verification_status: statusValue,
        verification_notes: verifyNotes.trim(),
        verification_checklist: checklist,
      });
      setSelected(res.listing);
      notify('Verification Updated', `Status set to ${statusValue.replace(/_/g, ' ')}.`, 'success');
      await loadAll();
    } catch (err) {
      notify('Verification Failed', (err as ApiError)?.message || 'Unable to update verification.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReview = async (action: string) => {
    if (!selected) return;
    if ((action === 'reject' || action === 'request_correction') && !reviewReason.trim()) {
      notify('Reason Required', 'Please enter a reason before rejecting or requesting correction.', 'warning');
      return;
    }
    setActionBusy(true);
    try {
      const res = await platformApi.marketplace.reviewListing(selected.id, {
        action,
        reason: reviewReason.trim(),
      });
      setSelected(res.listing);
      setReviewReason('');
      notify('Listing Updated', `Action "${action.replace(/_/g, ' ')}" completed.`, 'success');
      await loadAll();
    } catch (err) {
      notify('Action Failed', (err as ApiError)?.message || 'Unable to execute action.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleUploadImage = async () => {
    if (!selected || !imgFile) return;
    setActionBusy(true);
    try {
      const formData = new FormData();
      formData.append('image', imgFile);
      formData.append('is_primary', String(selected.images.length === 0));
      await apiClient.post(`/marketplace/properties/${selected.id}/images/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImgFile(null);
      notify('Image Uploaded', 'Property image added.', 'success');
      await loadAll();
    } catch (err) {
      notify('Upload Failed', (err as ApiError)?.message || 'Unable to upload image.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleUploadDocument = async () => {
    if (!selected || !docFile || !docTitle.trim()) {
      notify('Document Details Required', 'Select a file and enter a document title.', 'warning');
      return;
    }
    setActionBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', docFile);
      formData.append('title', docTitle.trim());
      formData.append('document_type', docType);
      await apiClient.post(`/marketplace/properties/${selected.id}/documents/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setDocFile(null);
      setDocTitle('');
      notify('Document Uploaded', 'Ownership/supporting document uploaded (unverified).', 'success');
      await loadAll();
    } catch (err) {
      notify('Upload Failed', (err as ApiError)?.message || 'Unable to upload document.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const counts = useMemo(() => {
    return {
      total: listings.length,
      pendingVer: listings.filter((l) => l.verification_status === 'pending_verification').length,
      verified: listings.filter((l) => l.verification_status === 'verified').length,
      published: listings.filter((l) => l.approval_status === 'approved' && l.listing_status === 'published').length,
    };
  }, [listings]);

  return (
    <DivisionShell
      divisionNumber="01"
      title="Property Marketplace & Listings"
      description="Unified property listing management: submission, verification, approval/rejection, images, ownership documents, publication status, and full history."
      scopeLabel={auth.organizationName ?? 'Keystone Real Estate'}
      activeTab={activeTab}
      onTabChange={(id) => {
        const next = id === 'enquiries' ? 'enquiries' : id === 'available' ? 'available' : 'listings';
        setActiveTab(next);
        setSearchParams({ subsection: next });
      }}
      tabs={[
        ...(isCustomerPortal
          ? [{ id: 'available', label: 'Available Properties', count: publicListings.length }]
          : []),
        { id: 'listings', label: isCustomerPortal ? 'My Submitted Listings' : 'Manage Property Listings', count: listings.length },
        { id: 'enquiries', label: 'Enquiries & Visits', count: enquiries.length },
      ]}
      headerActions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void loadAll()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          {canCreate && (
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Submit Listing
            </Button>
          )}
        </div>
      }
    >
      {activeTab === 'available' && (
        <div className="space-y-4">
          {loading ? (
            <LoadingIndicator label="Loading available properties..." />
          ) : publicListings.length === 0 ? (
            <EmptyState
              title="No available properties yet"
              description="Properties appear here once the company verifies, approves, and publishes them."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {publicListings.map((p) => {
                const img = p.images?.find((i) => i.is_primary) ?? p.images?.[0];
                return (
                  <Card key={p.id} className="overflow-hidden">
                    {img?.image ? (
                      <img src={img.image} alt={p.title} className="h-40 w-full object-cover" />
                    ) : (
                      <div className="flex h-40 items-center justify-center bg-muted text-xs text-muted-foreground">
                        No image
                      </div>
                    )}
                    <CardContent className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{p.category_name}</Badge>
                        <Badge variant="muted" className="capitalize">{p.listing_purpose}</Badge>
                      </div>
                      <p className="font-semibold text-foreground">{p.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {[p.location, p.city, p.district, p.state].filter(Boolean).join(', ')}
                      </p>
                      <p className="text-lg font-bold text-primary tabular-nums">{formatCurrency(p.price)}</p>
                      <p className="line-clamp-3 text-xs text-muted-foreground">{p.description}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.bedrooms ? `${p.bedrooms} Bed` : ''} {p.bathrooms ? `• ${p.bathrooms} Bath` : ''}{' '}
                        {p.built_up_area ? `• ${p.built_up_area} ${p.area_unit}` : ''}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'listings' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard label="Total Listings" value={counts.total} sublabel="MySQL records" />
            <KpiCard label="Pending Verification" value={counts.pendingVer} sublabel="Awaiting check" />
            <KpiCard label="Verified" value={counts.verified} sublabel="Ready for approval" />
            <KpiCard label="Published Live" value={counts.published} sublabel="Visible publicly" />
          </div>

          <Card>
            <CardHeader className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">Manage Property Listings</CardTitle>
                  <CardDescription>
                    Submit, verify, approve, reject, publish, edit, and inspect listing history in one place.
                  </CardDescription>
                </div>
              </div>

              {/* Filter Chips Operating on the Same Listing Records */}
              <div className="flex flex-wrap gap-1.5">
                {FILTER_BUCKETS.map((fb) => (
                  <button
                    key={fb.id}
                    type="button"
                    onClick={() => {
                      setBucket(fb.id);
                      setPage(1);
                    }}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      bucket === fb.id
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {fb.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search title, reference, city, location, or agent..."
                    className="pl-9"
                  />
                </div>
                <Select
                  value={purposeFilter}
                  onChange={(e) => {
                    setPurposeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="sm:w-44"
                >
                  <option value="all">All Purposes</option>
                  <option value="sale">Sale</option>
                  <option value="rent">Rent</option>
                  <option value="lease">Lease</option>
                </Select>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {loading ? (
                <LoadingIndicator label="Loading property listings from MySQL..." />
              ) : error ? (
                <ErrorState title="Unable to Load Listings" description={error} />
              ) : paginatedItems.length === 0 ? (
                <EmptyState
                  title="No matching property listings"
                  description="Try adjusting your filter or click Submit Listing to add a new property."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2.5 pr-3">Property</th>
                        <th className="py-2.5 pr-3">Category / Purpose</th>
                        <th className="py-2.5 pr-3">Price (₹)</th>
                        <th className="py-2.5 pr-3">Verification</th>
                        <th className="py-2.5 pr-3">Approval</th>
                        <th className="py-2.5 pr-3">Publication</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {paginatedItems.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/40">
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-foreground">{item.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.reference_number} • {item.city || item.location}
                              {item.agent_name ? ` • Agent: ${item.agent_name}` : ''}
                            </p>
                          </td>
                          <td className="py-3 pr-3 text-xs">
                            <Badge variant="outline">{item.category_name}</Badge>{' '}
                            <Badge variant="muted" className="capitalize">
                              {item.listing_purpose}
                            </Badge>
                          </td>
                          <td className="py-3 pr-3 font-semibold text-primary tabular-nums">
                            {formatCurrency(item.price)}
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge
                              label={item.verification_status.replace(/_/g, ' ')}
                              tone={STATUS_TONE[item.verification_status] ?? 'neutral'}
                            />
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge
                              label={item.approval_status.replace(/_/g, ' ')}
                              tone={STATUS_TONE[item.approval_status] ?? 'neutral'}
                            />
                          </td>
                          <td className="py-3 pr-3">
                            <StatusBadge
                              label={item.listing_status.replace(/_/g, ' ')}
                              tone={STATUS_TONE[item.listing_status] ?? 'neutral'}
                            />
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openDetailModal(item)}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Review
                              </Button>
                              {canCreate && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => openEditModal(item)}
                                  aria-label="Edit listing"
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
                page={page}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setPage}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'enquiries' && (
        <Card>
          <CardHeader>
            <CardTitle>Property Enquiries (Synced to CRM)</CardTitle>
            <CardDescription>Live enquiries submitted on verified, published listings.</CardDescription>
          </CardHeader>
          <CardContent>
            {enquiries.length === 0 ? (
              <EmptyState title="No enquiries yet" description="Published property enquiries will appear here automatically." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2.5 pr-3">Ref</th>
                      <th className="py-2.5 pr-3">Property</th>
                      <th className="py-2.5 pr-3">Enquirer</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {enquiries.map((e) => (
                      <tr key={e.id}>
                        <td className="py-3 pr-3 font-mono text-xs">{e.reference_number}</td>
                        <td className="py-3 pr-3 font-medium">{e.listing_title}</td>
                        <td className="py-3 pr-3 text-xs">
                          <p className="font-medium text-foreground">{e.enquirer_name}</p>
                          <p className="text-muted-foreground">{e.enquirer_email}</p>
                        </td>
                        <td className="py-3 pr-3">
                          <StatusBadge label={e.status} tone="info" />
                        </td>
                        <td className="py-3 text-xs text-muted-foreground">{formatDate(e.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Submit / Edit Listing Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Property Listing' : 'Submit New Property Listing'}
        description="Listings start in Pending Verification / Pending Approval until reviewed."
      >
        <form onSubmit={handleSaveListing} className="space-y-3">
          <div className="space-y-1">
            <Label>Property Title *</Label>
            <Input value={fTitle} onChange={(e) => setFTitle(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea rows={2} value={fDesc} onChange={(e) => setFDesc(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Category *</Label>
              <Select
                value={fCategory}
                onFocus={() => {
                  if (categories.length === 0) {
                    void apiClient
                      .get('/marketplace/categories/')
                      .then((r) => {
                        const rows: BackendCategory[] = Array.isArray(r.data)
                          ? r.data
                          : r.data?.results ?? [];
                        setCategories(rows);
                      })
                      .catch(() => {});
                  }
                }}
                onChange={(e) => setFCategory(e.target.value)}
                required
              >
                <option value="">Select category</option>
                {categories.some((c) => c.category_group === 'residential') && (
                  <optgroup label="Residential Properties">
                    {categories
                      .filter((c) => c.category_group === 'residential')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                )}
                {categories.some(
                  (c) => c.category_group === 'commercial' || c.category_group === 'industrial'
                ) && (
                  <optgroup label="Commercial Properties">
                    {categories
                      .filter(
                        (c) => c.category_group === 'commercial' || c.category_group === 'industrial'
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                )}
                {categories.some(
                  (c) => !['residential', 'commercial', 'industrial'].includes(c.category_group)
                ) && (
                  <optgroup label="Other">
                    {categories
                      .filter(
                        (c) =>
                          !['residential', 'commercial', 'industrial'].includes(c.category_group)
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                )}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Purpose *</Label>
              <Select value={fPurpose} onChange={(e) => setFPurpose(e.target.value as 'sale' | 'rent' | 'lease')}>
                <option value="sale">Sale</option>
                <option value="rent">Rent</option>
                <option value="lease">Lease</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Price (₹) *</Label>
              <Input type="number" min={0} value={fPrice} onChange={(e) => setFPrice(e.target.value)} required />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>City *</Label>
              <Input value={fCity} onChange={(e) => setFCity(e.target.value)} placeholder="Ernakulam" required />
            </div>
            <div className="space-y-1">
              <Label>District</Label>
              <Input value={fDistrict} onChange={(e) => setFDistrict(e.target.value)} placeholder="Ernakulam" />
            </div>
            <div className="space-y-1">
              <Label>State</Label>
              <Input value={fState} onChange={(e) => setFState(e.target.value)} placeholder="Kerala" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Address / Location</Label>
            <Input value={fLocation} onChange={(e) => setFLocation(e.target.value)} placeholder="Marine Drive, Kochi" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Area (sq ft)</Label>
              <Input type="number" value={fArea} onChange={(e) => setFArea(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Bedrooms</Label>
              <Input type="number" value={fBeds} onChange={(e) => setFBeds(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Bathrooms</Label>
              <Input type="number" value={fBaths} onChange={(e) => setFBaths(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Owner Information</Label>
            <Input value={fOwnership} onChange={(e) => setFOwnership(e.target.value)} placeholder="Owner name / ownership note" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Agent Name (Optional)</Label>
              <Input value={fAgentName} onChange={(e) => setFAgentName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Agent Contact</Label>
              <Input value={fAgentContact} onChange={(e) => setFAgentContact(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Agent Ref / ID</Label>
              <Input value={fAgentRef} onChange={(e) => setFAgentRef(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Submit Listing'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Unified Property Review, Verification, Approval, Uploads & History Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.reference_number} — ${selected.title}` : 'Listing Details'}
        description="Manage verification, approval/rejection, images, ownership documents, and history."
      >
        {selected && (
          <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1 text-sm">
            {/* Summary Statuses */}
            <div className="flex flex-wrap gap-2">
              <StatusBadge
                label={`Verification: ${selected.verification_status.replace(/_/g, ' ')}`}
                tone={STATUS_TONE[selected.verification_status] ?? 'neutral'}
              />
              <StatusBadge
                label={`Approval: ${selected.approval_status.replace(/_/g, ' ')}`}
                tone={STATUS_TONE[selected.approval_status] ?? 'neutral'}
              />
              <StatusBadge
                label={`Publication: ${selected.listing_status.replace(/_/g, ' ')}`}
                tone={STATUS_TONE[selected.listing_status] ?? 'neutral'}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <div>
                <p className="text-muted-foreground">Price</p>
                <p className="font-semibold text-primary">{formatCurrency(selected.price)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Location</p>
                <p className="font-medium">{selected.location || selected.city}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Owner Info</p>
                <p className="font-medium">{selected.ownership_info || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Agent Attribution</p>
                <p className="font-medium">
                  {selected.agent_name ? `${selected.agent_name} ${selected.agent_contact ? `(${selected.agent_contact})` : ''}` : 'Direct / Company'}
                </p>
              </div>
            </div>

            {selected.rejection_reason && (
              <div className="rounded-md border border-[#FECACA] bg-destructive-soft p-3 text-xs text-destructive">
                <strong>Rejection / Correction Reason:</strong> {selected.rejection_reason}
              </div>
            )}

            {/* Images & Ownership Documents */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold">
                  <ImageIcon className="h-4 w-4 text-primary" />
                  Property Images ({selected.images?.length ?? 0})
                </p>
                {canCreate && (
                  <div className="flex items-center gap-2">
                    <Input type="file" accept="image/*" onChange={(e) => setImgFile(e.target.files?.[0] ?? null)} className="text-xs" />
                    <Button size="sm" variant="outline" disabled={!imgFile || actionBusy} onClick={() => void handleUploadImage()}>
                      <Upload className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold">
                  <FileText className="h-4 w-4 text-primary" />
                  Ownership Documents ({selected.documents?.length ?? 0})
                </p>
                {selected.documents?.map((d) => (
                  <div key={d.id} className="flex items-center justify-between text-xs">
                    <span className="truncate">{d.title}</span>
                    <Badge variant="outline">{d.verification_status}</Badge>
                  </div>
                ))}
                {canCreate && (
                  <div className="space-y-1.5 pt-1">
                    <Input
                      placeholder="Document title (e.g. Title Deed)"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <Select value={docType} onChange={(e) => setDocType(e.target.value)} className="h-8 text-xs">
                        <option value="ownership_deed">Ownership Deed</option>
                        <option value="encumbrance_cert">Encumbrance Cert</option>
                        <option value="tax_receipt">Tax Receipt</option>
                      </Select>
                      <Input type="file" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} className="text-xs" />
                      <Button size="sm" variant="outline" disabled={!docFile || actionBusy} onClick={() => void handleUploadDocument()}>
                        <Upload className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Verification Section (Authorized Employees & Company Admin Only) */}
            {canVerifyAndApprove && (
              <div className="space-y-3 rounded-lg border border-border p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-secondary">
                  <ShieldCheck className="h-4 w-4" />
                  Property Verification
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {VERIFICATION_CHECKLIST_ITEMS.map((ci) => (
                    <Checkbox
                      key={ci.key}
                      label={ci.label}
                      checked={Boolean(checklist[ci.key])}
                      onChange={() =>
                        setChecklist((prev) => ({ ...prev, [ci.key]: !prev[ci.key] }))
                      }
                    />
                  ))}
                </div>
                <Textarea
                  rows={2}
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="Verification notes or reason (required for Needs Correction / Rejected)"
                  className="text-xs"
                />
                {selected.verified_by_email && (
                  <p className="text-[11px] text-muted-foreground">
                    Last verified by {selected.verified_by_email} on {selected.verified_at ? formatDate(selected.verified_at) : '-'}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={actionBusy} onClick={() => void handleVerify('verified')}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Verified
                  </Button>
                  <Button size="sm" variant="outline" disabled={actionBusy} onClick={() => void handleVerify('needs_correction')}>
                    Needs Correction
                  </Button>
                  <Button size="sm" variant="destructive" disabled={actionBusy} onClick={() => void handleVerify('rejected')}>
                    <XCircle className="h-3.5 w-3.5" />
                    Reject Verification
                  </Button>
                </div>
              </div>
            )}

            {/* Approval, Rejection & Publication Controls */}
            {canVerifyAndApprove && (
              <div className="space-y-3 rounded-lg border border-border p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-secondary">
                  Approval, Rejection &amp; Publication
                </p>
                <Input
                  value={reviewReason}
                  onChange={(e) => setReviewReason(e.target.value)}
                  placeholder="Approval comment or rejection reason (required for Reject)..."
                  className="text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={actionBusy} onClick={() => void handleReview('approve')}>
                    Approve
                  </Button>
                  <Button size="sm" variant="secondary" disabled={actionBusy} onClick={() => void handleReview('publish')}>
                    Publish Live
                  </Button>
                  <Button size="sm" variant="outline" disabled={actionBusy} onClick={() => void handleReview('unpublish')}>
                    Unpublish
                  </Button>
                  <Button size="sm" variant="destructive" disabled={actionBusy} onClick={() => void handleReview('reject')}>
                    Reject
                  </Button>
                  <Button size="sm" variant="outline" disabled={actionBusy} onClick={() => void handleReview('request_correction')}>
                    Request Correction
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Rule: Listing must be verified before it can be approved, and approved before it can be published publicly.
                </p>
              </div>
            )}

            {/* Resubmit action for owners/agents */}
            {!canVerifyAndApprove &&
              (selected.approval_status === 'rejected' ||
                selected.approval_status === 'correction_requested' ||
                selected.verification_status === 'needs_correction') && (
                <Button size="sm" disabled={actionBusy} onClick={() => void handleReview('submit')}>
                  Resubmit Corrected Listing
                </Button>
              )}

            {/* Immutable Approval & Verification History */}
            <div className="space-y-2 rounded-lg border border-border p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <History className="h-4 w-4" />
                Listing History
              </p>
              {!selected.approval_history || selected.approval_history.length === 0 ? (
                <p className="text-xs text-muted-foreground">No verification or approval actions recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {selected.approval_history.map((h) => (
                    <div key={h.id} className="rounded border border-border bg-background p-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{h.action}</span>
                        <span className="text-muted-foreground">{formatDate(h.created_at)}</span>
                      </div>
                      <p className="text-muted-foreground">By {h.performed_by_email || 'System'}</p>
                      {h.reason && <p className="mt-0.5 text-foreground">{h.reason}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </DivisionShell>
  );
}
