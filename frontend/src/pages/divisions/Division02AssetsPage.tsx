import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  IndianRupee,
  Plus,
  RefreshCw,
  Search,
  TrendingUp,
  Upload,
  Wrench,
} from 'lucide-react';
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

interface AssetSummary {
  id: number;
  reference_number: string;
  title: string;
  category_group: string;
  subtype: string;
  ownership_type: string;
  location: string;
  address: string;
  city: string;
  district: string;
  state: string;
  area_sqft: string | null;
  acquisition_date: string | null;
  acquisition_cost: string | null;
  current_valuation: string | null;
  asset_status: string;
  notes: string;
  paid_maintenance_total?: string;
  pending_maintenance_total?: string;
  documents_count?: number;
  valuations_count?: number;
  maintenance_count?: number;
  acquisitions_count?: number;
}

interface AcquisitionRecord {
  id: number;
  reference_number: string;
  previous_owner_name: string;
  purchase_date: string;
  purchase_amount: string;
  transaction_reference: string;
  transfer_status: string;
  finance_sync_status: string;
  verified_by_email?: string;
  verified_at?: string | null;
  notes: string;
}

interface ValuationRecord {
  id: number;
  valuation_amount: string;
  valuation_date: string;
  valuation_type: string;
  valuation_source: string;
  remarks: string;
  recorded_by_email?: string;
}

interface DocumentRecord {
  id: number;
  document_type: string;
  title: string;
  reference_code: string;
  file: string;
  verification_status: string;
  created_at: string;
}

interface MaintenanceRecord {
  id: number;
  reference_number: string;
  title: string;
  description: string;
  vendor_name: string;
  expense_category: string;
  amount: string;
  payment_status: string;
  maintenance_status: string;
  scheduled_date: string | null;
  completed_date: string | null;
  finance_sync_status: string;
  finance_reference: string;
  created_at: string;
}

interface HistoryRecord {
  id: number;
  previous_status: string;
  new_status: string;
  reason: string;
  changed_by_email?: string;
  created_at: string;
}

interface AssetProfile extends AssetSummary {
  acquisitions: AcquisitionRecord[];
  valuations: ValuationRecord[];
  documents: DocumentRecord[];
  maintenance_records: MaintenanceRecord[];
  status_history: HistoryRecord[];
}

interface PortfolioReport {
  currency: string;
  total_property_assets: number;
  owned_properties: number;
  managed_properties: number;
  available_properties: number;
  occupied_properties: number;
  properties_under_maintenance: number;
  vacant_properties: number;
  total_acquisition_value: string | number;
  latest_recorded_valuation_total: string | number;
  maintenance_expenses: {
    paid_total: string | number;
    pending_total: string | number;
    total_records: number;
  };
  by_category_group: Array<{
    category_group: string;
    count: number;
    acquisition_total: string | null;
    valuation_total: string | null;
  }>;
  by_city: Array<{
    city: string;
    count: number;
    valuation_total: string | null;
  }>;
  by_status: Array<{
    asset_status: string;
    count: number;
  }>;
}

const STATUS_TONE: Record<string, StatusTone> = {
  active: 'success',
  occupied: 'info',
  vacant: 'neutral',
  under_maintenance: 'warning',
  under_renovation: 'warning',
  disposed: 'danger',
  inactive: 'danger',
  verified: 'success',
  verified_completed: 'success',
  paid: 'success',
  completed: 'success',
  pending: 'warning',
  initiated: 'warning',
  requested: 'warning',
  under_review: 'info',
  rejected: 'danger',
  cancelled: 'danger',
};

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'ownership', label: 'Ownership & Acquisition' },
  { id: 'valuations', label: 'Valuation History' },
  { id: 'documents', label: 'Documents' },
  { id: 'maintenance', label: 'Maintenance History' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'history', label: 'Activity History' },
] as const;

type ProfileTab = (typeof PROFILE_TABS)[number]['id'];

export function Division02AssetsPage() {
  const { auth } = useAuth();
  const { notify } = useNotifications();

  const [assets, setAssets] = useState<AssetSummary[]>([]);
  const [report, setReport] = useState<PortfolioReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & inline report drawer
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [ownershipFilter, setOwnershipFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('');
  const [sortBy, setSortBy] = useState('-created_at');
  const [showReportPanel, setShowReportPanel] = useState(false);

  const canManage =
    auth.userCategory === 'company_admin' || auth.userCategory === 'company_employee';
  const canApprove = auth.userCategory === 'company_admin';

  // Single Unified Add / Edit Asset Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AssetSummary | null>(null);
  const [saving, setSaving] = useState(false);

  // 1. Basic Property Information
  const [fTitle, setFTitle] = useState('');
  const [fType, setFType] = useState('residential');
  const [fSubtype, setFSubtype] = useState('');
  const [fLocation, setFLocation] = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fCity, setFCity] = useState('');
  const [fDistrict, setFDistrict] = useState('');
  const [fState, setFState] = useState('Kerala');
  const [fArea, setFArea] = useState('');
  const [fStatus, setFStatus] = useState('active');
  const [fNotes, setFNotes] = useState('');

  // 2. Ownership & Acquisition
  const [fOwnershipType, setFOwnershipType] = useState('company_owned');
  const [fPrevOwner, setFPrevOwner] = useState('');
  const [fAcqDate, setFAcqDate] = useState('');
  const [fAcqCost, setFAcqCost] = useState('');
  const [fTxRef, setFTxRef] = useState('');

  // 3. Valuation
  const [fValAmount, setFValAmount] = useState('');
  const [fValDate, setFValDate] = useState('');
  const [fValSource, setFValSource] = useState('');

  // 4. Initial Document Upload
  const [fDocTitle, setFDocTitle] = useState('');
  const [fDocType, setFDocType] = useState('ownership_deed');
  const [fDocFile, setFDocFile] = useState<File | null>(null);

  // 5 & 6. Initial Maintenance / Expense
  const [fMaintTitle, setFMaintTitle] = useState('');
  const [fMaintCategory, setFMaintCategory] = useState('general_maintenance');
  const [fMaintDate, setFMaintDate] = useState('');
  const [fMaintVendor, setFMaintVendor] = useState('');
  const [fMaintAmount, setFMaintAmount] = useState('');
  const [fMaintPayStatus, setFMaintPayStatus] = useState('pending');

  // Single Unified Asset Detail Profile Modal
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState<AssetProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileTab, setProfileTab] = useState<ProfileTab>('overview');
  const [actionBusy, setActionBusy] = useState(false);

  // Profile inline add forms
  const [newStatus, setNewStatus] = useState('active');
  const [statusReason, setStatusReason] = useState('');
  const [valAmount, setValAmount] = useState('');
  const [valDate, setValDate] = useState(new Date().toISOString().slice(0, 10));
  const [valType, setValType] = useState('market');
  const [valSource, setValSource] = useState('');
  const [valRemarks, setValRemarks] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState('ownership_deed');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [mTitle, setMTitle] = useState('');
  const [mCategory, setMCategory] = useState('general_maintenance');
  const [mVendor, setMVendor] = useState('');
  const [mAmount, setMAmount] = useState('');
  const [mPayStatus, setMPayStatus] = useState('pending');
  const [mStatus, setMStatus] = useState('requested');
  const [mDate, setMDate] = useState('');
  const [acqOwner, setAcqOwner] = useState('');
  const [acqDate, setAcqDate] = useState(new Date().toISOString().slice(0, 10));
  const [acqAmount, setAcqAmount] = useState('');
  const [acqRef, setAcqRef] = useState('');

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const reportParams: Record<string, string> = {};
      if (typeFilter !== 'all') reportParams.category_group = typeFilter;
      if (statusFilter !== 'all') reportParams.asset_status = statusFilter;
      if (cityFilter.trim()) reportParams.city = cityFilter.trim();

      const listParams: Record<string, string | number> = {
        page_size: 100,
        ordering: sortBy,
      };
      if (search.trim()) listParams.search = search.trim();
      if (typeFilter !== 'all') listParams.category_group = typeFilter;
      if (ownershipFilter !== 'all') listParams.ownership_type = ownershipFilter;
      if (statusFilter !== 'all') listParams.asset_status = statusFilter;
      if (cityFilter.trim()) listParams.city = cityFilter.trim();

      const [listRes, repRes] = await Promise.all([
        platformApi.assets.listAssets(listParams),
        platformApi.assets.getReport(reportParams),
      ]);

      setAssets(Array.isArray(listRes) ? listRes : listRes?.results ?? []);
      setReport(repRes);
    } catch (err) {
      setError((err as ApiError)?.message || 'Unable to load Property Portfolio from backend.');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, ownershipFilter, statusFilter, cityFilter, sortBy]);

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  const openAssetProfile = async (assetId: number, initialTab: ProfileTab = 'overview') => {
    setProfileOpen(true);
    setProfileTab(initialTab);
    setProfileLoading(true);
    try {
      const data: AssetProfile = await platformApi.assets.getAssetProfile(assetId);
      setProfile(data);
      setNewStatus(data.asset_status);
    } catch (err) {
      notify('Load Failed', (err as ApiError)?.message || 'Unable to load asset profile.', 'error');
      setProfileOpen(false);
    } finally {
      setProfileLoading(false);
    }
  };

  const refreshProfile = async (assetId: number) => {
    const data: AssetProfile = await platformApi.assets.getAssetProfile(assetId);
    setProfile(data);
    await loadPortfolio();
  };

  const { page, pageSize, totalItems, totalPages, paginatedItems, setPage } = usePagination(assets, 8);

  const openAddModal = () => {
    setEditing(null);
    setFTitle('');
    setFType('residential');
    setFSubtype('');
    setFLocation('');
    setFAddress('');
    setFCity('');
    setFDistrict('');
    setFState('Kerala');
    setFArea('');
    setFStatus('active');
    setFNotes('');
    setFOwnershipType('company_owned');
    setFPrevOwner('');
    setFAcqDate('');
    setFAcqCost('');
    setFTxRef('');
    setFValAmount('');
    setFValDate('');
    setFValSource('');
    setFDocTitle('');
    setFDocFile(null);
    setFMaintTitle('');
    setFMaintVendor('');
    setFMaintAmount('');
    setFMaintDate('');
    setFMaintPayStatus('pending');
    setFormOpen(true);
  };

  const openEditModal = (asset: AssetSummary) => {
    setEditing(asset);
    setFTitle(asset.title);
    setFType(asset.category_group);
    setFSubtype(asset.subtype || '');
    setFLocation(asset.location);
    setFAddress(asset.address || '');
    setFCity(asset.city || '');
    setFDistrict(asset.district || '');
    setFState(asset.state || 'Kerala');
    setFArea(asset.area_sqft || '');
    setFStatus(asset.asset_status);
    setFNotes(asset.notes || '');
    setFOwnershipType(asset.ownership_type);
    setFAcqDate(asset.acquisition_date || '');
    setFAcqCost(asset.acquisition_cost || '');
    setFValAmount(asset.current_valuation || '');
    setFormOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim() || !fLocation.trim()) {
      notify('Validation Error', 'Property name and location are required.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: fTitle.trim(),
        category_group: fType,
        subtype: fSubtype.trim(),
        ownership_type: fOwnershipType,
        location: fLocation.trim(),
        address: fAddress.trim(),
        city: fCity.trim(),
        district: fDistrict.trim(),
        state: fState.trim(),
        area_sqft: fArea || null,
        acquisition_date: fAcqDate || null,
        acquisition_cost: fAcqCost || null,
        current_valuation: fValAmount || fAcqCost || null,
        asset_status: fStatus,
        notes: fNotes.trim(),
      };

      let assetId: number;
      if (editing) {
        const updated = await platformApi.assets.updateAsset(editing.id, payload);
        assetId = updated.id;
        notify('Asset Updated', `${updated.reference_number} updated successfully.`, 'success');
      } else {
        const created = await platformApi.assets.createAsset(payload);
        assetId = created.id;

        // Attach optional initial records cleanly under the exact same Asset ID
        if (fPrevOwner.trim() && fAcqDate && fAcqCost) {
          await platformApi.assets.createAcquisition({
            asset: assetId,
            property_title: fTitle.trim(),
            category_group: fType,
            location: fLocation.trim(),
            previous_owner_name: fPrevOwner.trim(),
            purchase_date: fAcqDate,
            purchase_amount: fAcqCost,
            transaction_reference: fTxRef.trim(),
          });
        }
        if (fValAmount && fValDate) {
          await platformApi.assets.createValuation({
            asset: assetId,
            valuation_amount: fValAmount,
            valuation_date: fValDate,
            valuation_type: 'market',
            valuation_source: fValSource.trim(),
          });
        }
        if (fDocFile && fDocTitle.trim()) {
          const fd = new FormData();
          fd.append('asset', String(assetId));
          fd.append('document_type', fDocType);
          fd.append('title', fDocTitle.trim());
          fd.append('file', fDocFile);
          await platformApi.assets.uploadDocument(fd);
        }
        if (fMaintTitle.trim()) {
          await platformApi.assets.createMaintenance({
            asset: assetId,
            title: fMaintTitle.trim(),
            expense_category: fMaintCategory,
            vendor_name: fMaintVendor.trim(),
            amount: fMaintAmount || '0.00',
            payment_status: fMaintPayStatus,
            scheduled_date: fMaintDate || null,
          });
        }
        notify('Asset Registered', `${created.reference_number} created in Property Portfolio.`, 'success');
      }

      setFormOpen(false);
      await loadPortfolio();
      if (profileOpen && profile?.id === assetId) {
        await refreshProfile(assetId);
      }
    } catch (err) {
      notify('Save Failed', (err as ApiError)?.message || 'Could not save asset record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params: Record<string, string> = {};
      if (typeFilter !== 'all') params.category_group = typeFilter;
      if (statusFilter !== 'all') params.asset_status = statusFilter;
      if (cityFilter.trim()) params.city = cityFilter.trim();
      const blob = await platformApi.assets.exportPortfolioCsv(params);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'keystone_property_portfolio_inr.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      notify('Export Complete', 'Property Portfolio CSV downloaded.', 'success');
    } catch (err) {
      notify('Export Failed', (err as ApiError)?.message || 'Unable to export CSV.', 'error');
    }
  };

  const expensesTotal = useMemo(() => {
    const records = profile?.maintenance_records ?? [];
    const paid = records
      .filter((r) => r.payment_status === 'paid')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const pending = records
      .filter((r) => r.payment_status === 'pending' || r.payment_status === 'approved')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    return { paid, pending };
  }, [profile]);

  return (
    <DivisionShell
      divisionNumber="02"
      title="Property & Asset Management"
      description="Unified Property Portfolio: manage company-owned assets, ownership & acquisition, valuations, documents, maintenance, expenses, and portfolio reports from one place."
      scopeLabel={auth.organizationName ?? 'Keystone Real Estate'}
      activeTab="portfolio"
      onTabChange={() => {}}
      tabs={[{ id: 'portfolio', label: 'Property Portfolio', count: assets.length }]}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowReportPanel((v) => !v)}>
            <TrendingUp className="h-4 w-4" />
            {showReportPanel ? 'Hide Report' : 'Portfolio Report'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void handleExportCsv()}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => void loadPortfolio()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          {canManage && (
            <Button size="sm" onClick={openAddModal}>
              <Plus className="h-4 w-4" />
              Add Asset
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {/* Real Database-Computed Portfolio KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
          <KpiCard
            label="Total Registered Assets"
            value={report?.total_property_assets ?? 0}
            sublabel={`${report?.owned_properties ?? 0} owned • ${report?.managed_properties ?? 0} managed`}
            icon={<Building2 className="h-4 w-4" />}
          />
          <KpiCard
            label="Total Acquisition Cost"
            value={formatCurrency(report?.total_acquisition_value ?? 0)}
            sublabel="Historical cost (INR)"
            icon={<IndianRupee className="h-4 w-4" />}
          />
          <KpiCard
            label="Current Market Value"
            value={formatCurrency(report?.latest_recorded_valuation_total ?? 0)}
            sublabel="Latest recorded valuations"
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <KpiCard
            label="Maintenance Expenses"
            value={formatCurrency(report?.maintenance_expenses?.paid_total ?? 0)}
            sublabel={`Pending unpaid: ${formatCurrency(report?.maintenance_expenses?.pending_total ?? 0)}`}
            icon={<Wrench className="h-4 w-4" />}
          />
        </div>

        {/* Status Summary Strip */}
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Available (Active / Vacant)</p>
              <p className="font-display text-xl font-bold text-success">{report?.available_properties ?? 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Occupied Assets</p>
              <p className="font-display text-xl font-bold text-primary">{report?.occupied_properties ?? 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Under Maintenance</p>
              <p className="font-display text-xl font-bold text-warning">{report?.properties_under_maintenance ?? 0}</p>
            </CardContent>
          </Card>
        </div>

        {/* Integrated Portfolio Reports Panel (inside the same page — NOT a separate module) */}
        {showReportPanel && report && (
          <Card className="border-primary/20">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Portfolio Report Summary (Live MySQL Aggregates)</CardTitle>
                  <CardDescription>Filtered by active Property Type, Status, and City selections below.</CardDescription>
                </div>
                <Button size="sm" variant="outline" onClick={() => void handleExportCsv()}>
                  <Download className="h-4 w-4" />
                  Download CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="font-semibold uppercase tracking-wide text-muted-foreground">By Property Type</p>
                {report.by_category_group.length === 0 ? (
                  <p className="text-muted-foreground">No records</p>
                ) : (
                  report.by_category_group.map((g) => (
                    <div key={g.category_group} className="flex items-center justify-between">
                      <span className="capitalize">{g.category_group.replace(/_/g, ' ')} ({g.count})</span>
                      <span className="font-semibold">{formatCurrency(g.valuation_total ?? 0)}</span>
                    </div>
                  ))
                )}
              </div>
              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="font-semibold uppercase tracking-wide text-muted-foreground">By City / Location</p>
                {report.by_city.length === 0 ? (
                  <p className="text-muted-foreground">No records</p>
                ) : (
                  report.by_city.map((c) => (
                    <div key={c.city || 'unspecified'} className="flex items-center justify-between">
                      <span>{c.city || 'Unspecified'} ({c.count})</span>
                      <span className="font-semibold">{formatCurrency(c.valuation_total ?? 0)}</span>
                    </div>
                  ))
                )}
              </div>
              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="font-semibold uppercase tracking-wide text-muted-foreground">By Asset Status</p>
                {report.by_status.length === 0 ? (
                  <p className="text-muted-foreground">No records</p>
                ) : (
                  report.by_status.map((s) => (
                    <div key={s.asset_status} className="flex items-center justify-between">
                      <span className="capitalize">{s.asset_status.replace(/_/g, ' ')}</span>
                      <span className="font-semibold">{s.count}</span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Central Property Portfolio Table */}
        <Card>
          <CardHeader className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search Asset ID, name, location..."
                  className="pl-9"
                />
              </div>
              <Select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
                <option value="all">All Types</option>
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="land_plots">Land &amp; Plots</option>
                <option value="industrial">Industrial</option>
                <option value="agricultural">Agricultural</option>
              </Select>
              <Select value={ownershipFilter} onChange={(e) => { setOwnershipFilter(e.target.value); setPage(1); }}>
                <option value="all">All Ownership</option>
                <option value="company_owned">Company Owned</option>
                <option value="company_acquired">Company Acquired</option>
                <option value="company_managed">Company Managed</option>
                <option value="external_managed">External Managed</option>
              </Select>
              <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="vacant">Vacant</option>
                <option value="occupied">Occupied</option>
                <option value="under_maintenance">Under Maintenance</option>
                <option value="under_renovation">Under Renovation</option>
                <option value="disposed">Disposed</option>
              </Select>
              <Select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="-created_at">Newest First</option>
                <option value="-current_valuation">Highest Value</option>
                <option value="-acquisition_cost">Highest Cost</option>
                <option value="-acquisition_date">Latest Acquisition</option>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Input
                value={cityFilter}
                onChange={(e) => { setCityFilter(e.target.value); setPage(1); }}
                placeholder="Filter by city (e.g. Kochi)"
                className="max-w-xs"
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {loading ? (
              <LoadingIndicator label="Loading Property Portfolio from MySQL..." />
            ) : error ? (
              <ErrorState title="Portfolio Unavailable" description={error} />
            ) : paginatedItems.length === 0 ? (
              <EmptyState
                title="No assets in Property Portfolio"
                description="Click Add Asset to register your first company-owned or managed property."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2.5 pr-3">Asset ID</th>
                      <th className="py-2.5 pr-3">Property Name</th>
                      <th className="py-2.5 pr-3">Type</th>
                      <th className="py-2.5 pr-3">Location</th>
                      <th className="py-2.5 pr-3">Ownership</th>
                      <th className="py-2.5 pr-3">Acq. Date</th>
                      <th className="py-2.5 pr-3">Acq. Cost (₹)</th>
                      <th className="py-2.5 pr-3">Current Value (₹)</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedItems.map((asset) => (
                      <tr key={asset.id} className="hover:bg-muted/40">
                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-primary">
                          <button
                            type="button"
                            className="cursor-pointer hover:underline"
                            onClick={() => void openAssetProfile(asset.id)}
                          >
                            {asset.reference_number}
                          </button>
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-foreground">{asset.title}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {asset.documents_count ?? 0} docs • {asset.valuations_count ?? 0} vals • {asset.maintenance_count ?? 0} maint
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-xs capitalize">
                          <Badge variant="outline">{asset.category_group.replace(/_/g, ' ')}</Badge>
                        </td>
                        <td className="py-3 pr-3 text-xs">
                          <p>{asset.city || asset.location}</p>
                          {asset.state && <p className="text-muted-foreground">{asset.state}</p>}
                        </td>
                        <td className="py-3 pr-3 text-xs capitalize">{asset.ownership_type.replace(/_/g, ' ')}</td>
                        <td className="py-3 pr-3 text-xs text-muted-foreground">
                          {asset.acquisition_date ? formatDate(asset.acquisition_date) : '—'}
                        </td>
                        <td className="py-3 pr-3 text-xs font-medium tabular-nums">
                          {asset.acquisition_cost ? formatCurrency(asset.acquisition_cost) : '—'}
                        </td>
                        <td className="py-3 pr-3 text-xs font-semibold text-primary tabular-nums">
                          {asset.current_valuation ? formatCurrency(asset.current_valuation) : '—'}
                        </td>
                        <td className="py-3 pr-3">
                          <StatusBadge
                            label={asset.asset_status.replace(/_/g, ' ')}
                            tone={STATUS_TONE[asset.asset_status] ?? 'neutral'}
                          />
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button size="sm" variant="outline" onClick={() => void openAssetProfile(asset.id)}>
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Button>
                            {canManage && (
                              <Button size="icon" variant="ghost" onClick={() => openEditModal(asset)} aria-label="Edit asset">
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

      {/* SINGLE UNIFIED ADD / EDIT ASSET FORM */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Asset — ${editing.reference_number}` : 'Add New Property Asset'}
        description="All property, ownership, valuation, document, maintenance, and expense details in one unified form."
      >
        <form onSubmit={handleSaveAsset} className="max-h-[75vh] space-y-3 overflow-y-auto pr-1 text-sm">
          {/* 1. Basic Property Information */}
          <details open className="rounded-lg border border-border p-3">
            <summary className="flex cursor-pointer items-center justify-between font-semibold">
              <span>1. Basic Property Information</span>
              <ChevronDown className="h-4 w-4" />
            </summary>
            <div className="mt-3 space-y-3">
              <p className="text-[11px] text-muted-foreground">
                Asset ID: {editing ? editing.reference_number : 'Automatically generated uniquely (KST-AST-...)'}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Property Name *</Label>
                  <Input value={fTitle} onChange={(e) => setFTitle(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>Property Type *</Label>
                  <Select value={fType} onChange={(e) => setFType(e.target.value)}>
                    <option value="residential">Residential</option>
                    <option value="commercial">Commercial</option>
                    <option value="land_plots">Land &amp; Plots</option>
                    <option value="industrial">Industrial</option>
                    <option value="agricultural">Agricultural</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Subtype</Label>
                  <Input value={fSubtype} onChange={(e) => setFSubtype(e.target.value)} placeholder="e.g. Apartment, Office" />
                </div>
                <div className="space-y-1">
                  <Label>Asset Status</Label>
                  <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
                    <option value="active">Active</option>
                    <option value="vacant">Vacant</option>
                    <option value="occupied">Occupied</option>
                    <option value="under_maintenance">Under Maintenance</option>
                    <option value="under_renovation">Under Renovation</option>
                    <option value="disposed">Disposed</option>
                  </Select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Location / Locality *</Label>
                  <Input value={fLocation} onChange={(e) => setFLocation(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>City</Label>
                  <Input value={fCity} onChange={(e) => setFCity(e.target.value)} placeholder="Ernakulam" />
                </div>
                <div className="space-y-1">
                  <Label>District</Label>
                  <Input value={fDistrict} onChange={(e) => setFDistrict(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>State</Label>
                  <Input value={fState} onChange={(e) => setFState(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Area (sq ft)</Label>
                  <Input type="number" value={fArea} onChange={(e) => setFArea(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Full Address</Label>
                <Textarea rows={2} value={fAddress} onChange={(e) => setFAddress(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Description / Notes</Label>
                <Textarea rows={2} value={fNotes} onChange={(e) => setFNotes(e.target.value)} />
              </div>
            </div>
          </details>

          {/* 2. Ownership & Acquisition */}
          <details className="rounded-lg border border-border p-3">
            <summary className="flex cursor-pointer items-center justify-between font-semibold">
              <span>2. Ownership &amp; Acquisition</span>
              <ChevronDown className="h-4 w-4" />
            </summary>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Ownership Type</Label>
                <Select value={fOwnershipType} onChange={(e) => setFOwnershipType(e.target.value)}>
                  <option value="company_owned">Company Owned</option>
                  <option value="company_acquired">Company Acquired</option>
                  <option value="company_managed">Company Managed</option>
                  <option value="external_managed">Externally Owned (Managed)</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Acquisition Date</Label>
                <Input type="date" value={fAcqDate} onChange={(e) => setFAcqDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Acquisition Cost (₹)</Label>
                <Input type="number" min={0} value={fAcqCost} onChange={(e) => setFAcqCost(e.target.value)} />
              </div>
              {!editing && (
                <>
                  <div className="space-y-1">
                    <Label>Previous Owner / Seller</Label>
                    <Input value={fPrevOwner} onChange={(e) => setFPrevOwner(e.target.value)} />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Registration / Transaction Ref</Label>
                    <Input value={fTxRef} onChange={(e) => setFTxRef(e.target.value)} />
                  </div>
                </>
              )}
            </div>
          </details>

          {/* 3. Valuation */}
          <details className="rounded-lg border border-border p-3">
            <summary className="flex cursor-pointer items-center justify-between font-semibold">
              <span>3. Valuation</span>
              <ChevronDown className="h-4 w-4" />
            </summary>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Current Market Value (₹)</Label>
                <Input type="number" min={0} value={fValAmount} onChange={(e) => setFValAmount(e.target.value)} />
              </div>
              {!editing && (
                <>
                  <div className="space-y-1">
                    <Label>Valuation Date</Label>
                    <Input type="date" value={fValDate} onChange={(e) => setFValDate(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label>Valuer Details</Label>
                    <Input value={fValSource} onChange={(e) => setFValSource(e.target.value)} />
                  </div>
                </>
              )}
            </div>
          </details>

          {/* 4. Property Documents (Initial Upload on Create) */}
          {!editing && (
            <details className="rounded-lg border border-border p-3">
              <summary className="flex cursor-pointer items-center justify-between font-semibold">
                <span>4. Property Documents</span>
                <ChevronDown className="h-4 w-4" />
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Document Title</Label>
                  <Input value={fDocTitle} onChange={(e) => setFDocTitle(e.target.value)} placeholder="e.g. Title Deed" />
                </div>
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Select value={fDocType} onChange={(e) => setFDocType(e.target.value)}>
                    <option value="ownership_deed">Ownership Document</option>
                    <option value="purchase_agreement">Purchase Agreement</option>
                    <option value="tax_document">Property Tax Receipt</option>
                    <option value="approval_permit">Approval / Permit</option>
                    <option value="valuation_report">Valuation Report</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Upload File</Label>
                  <Input type="file" onChange={(e) => setFDocFile(e.target.files?.[0] ?? null)} />
                </div>
              </div>
            </details>
          )}

          {/* 5 & 6. Maintenance & Initial Expense (on Create) */}
          {!editing && (
            <details className="rounded-lg border border-border p-3">
              <summary className="flex cursor-pointer items-center justify-between font-semibold">
                <span>5. Maintenance &amp; Expenses (Optional)</span>
                <ChevronDown className="h-4 w-4" />
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Maintenance / Expense Title</Label>
                  <Input value={fMaintTitle} onChange={(e) => setFMaintTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Input value={fMaintCategory} onChange={(e) => setFMaintCategory(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Vendor Name</Label>
                  <Input value={fMaintVendor} onChange={(e) => setFMaintVendor(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Scheduled Date</Label>
                  <Input type="date" value={fMaintDate} onChange={(e) => setFMaintDate(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Amount (₹)</Label>
                  <Input type="number" min={0} value={fMaintAmount} onChange={(e) => setFMaintAmount(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Payment Status</Label>
                  <Select value={fMaintPayStatus} onChange={(e) => setFMaintPayStatus(e.target.value)}>
                    <option value="pending">Pending (Unpaid)</option>
                    <option value="approved">Approved</option>
                    <option value="paid">Paid</option>
                  </Select>
                </div>
              </div>
            </details>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Asset'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* SINGLE UNIFIED ASSET DETAIL PROFILE */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={profile ? `${profile.reference_number} — ${profile.title}` : 'Asset Profile'}
        description="Complete property record fetched live by Asset ID."
      >
        {profileLoading || !profile ? (
          <LoadingIndicator label="Loading asset profile..." />
        ) : (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-sm">
            {/* Internal tabs inside the ONE Asset Profile */}
            <div className="flex flex-wrap gap-1 border-b border-border pb-2">
              {PROFILE_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileTab(t.id)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    profileTab === t.id
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {profileTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs sm:grid-cols-3">
                  <div><p className="text-muted-foreground">Asset ID</p><p className="font-mono font-semibold text-primary">{profile.reference_number}</p></div>
                  <div><p className="text-muted-foreground">Type</p><p className="capitalize font-medium">{profile.category_group.replace(/_/g, ' ')}</p></div>
                  <div><p className="text-muted-foreground">Ownership</p><p className="capitalize font-medium">{profile.ownership_type.replace(/_/g, ' ')}</p></div>
                  <div><p className="text-muted-foreground">Location</p><p className="font-medium">{profile.location} {profile.city ? `(${profile.city})` : ''}</p></div>
                  <div><p className="text-muted-foreground">Acquisition Cost</p><p className="font-semibold">{profile.acquisition_cost ? formatCurrency(profile.acquisition_cost) : '—'}</p></div>
                  <div><p className="text-muted-foreground">Current Valuation</p><p className="font-semibold text-primary">{profile.current_valuation ? formatCurrency(profile.current_valuation) : '—'}</p></div>
                  <div><p className="text-muted-foreground">Paid Maintenance</p><p className="font-semibold text-success">{formatCurrency(expensesTotal.paid)}</p></div>
                  <div><p className="text-muted-foreground">Pending Bills</p><p className="font-semibold text-warning">{formatCurrency(expensesTotal.pending)}</p></div>
                  <div><p className="text-muted-foreground">Status</p><StatusBadge label={profile.asset_status.replace(/_/g, ' ')} tone={STATUS_TONE[profile.asset_status] ?? 'neutral'} /></div>
                </div>

                {canManage && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold">Update Asset Status (logged in Activity History)</p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="sm:w-48">
                        <option value="active">Active</option>
                        <option value="vacant">Vacant</option>
                        <option value="occupied">Occupied</option>
                        <option value="under_maintenance">Under Maintenance</option>
                        <option value="under_renovation">Under Renovation</option>
                        <option value="disposed">Disposed</option>
                      </Select>
                      <Input value={statusReason} onChange={(e) => setStatusReason(e.target.value)} placeholder="Reason for status change..." />
                      <Button
                        size="sm"
                        disabled={actionBusy}
                        onClick={async () => {
                          setActionBusy(true);
                          try {
                            await platformApi.assets.updateAssetStatus(profile.id, { asset_status: newStatus, reason: statusReason });
                            setStatusReason('');
                            notify('Status Updated', `Asset marked ${newStatus.replace(/_/g, ' ')}.`, 'success');
                            await refreshProfile(profile.id);
                          } catch (err) {
                            notify('Update Failed', (err as ApiError)?.message || 'Error updating status.', 'error');
                          } finally {
                            setActionBusy(false);
                          }
                        }}
                      >
                        Update
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {profileTab === 'ownership' && (
              <div className="space-y-3">
                {profile.acquisitions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No acquisition transfer records recorded yet.</p>
                ) : (
                  profile.acquisitions.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs">
                      <div>
                        <p className="font-semibold">{a.reference_number} — From {a.previous_owner_name}</p>
                        <p className="text-muted-foreground">{formatDate(a.purchase_date)} • {formatCurrency(a.purchase_amount)} • Ref: {a.transaction_reference || '—'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge label={a.transfer_status.replace(/_/g, ' ')} tone={STATUS_TONE[a.transfer_status] ?? 'neutral'} />
                        {canApprove && a.transfer_status !== 'verified_completed' && (
                          <Button
                            size="sm"
                            disabled={actionBusy}
                            onClick={async () => {
                              setActionBusy(true);
                              try {
                                await platformApi.assets.verifyAcquisition(a.id, 'Verified from Asset Profile.');
                                notify('Acquisition Verified', `${a.reference_number} completed.`, 'success');
                                await refreshProfile(profile.id);
                              } catch (err) {
                                notify('Verification Failed', (err as ApiError)?.message || 'Error.', 'error');
                              } finally {
                                setActionBusy(false);
                              }
                            }}
                          >
                            Verify &amp; Complete
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
                {canManage && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold">Add Acquisition Record</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input placeholder="Previous Owner / Seller *" value={acqOwner} onChange={(e) => setAcqOwner(e.target.value)} />
                      <Input type="date" value={acqDate} onChange={(e) => setAcqDate(e.target.value)} />
                      <Input type="number" placeholder="Purchase Amount (₹) *" value={acqAmount} onChange={(e) => setAcqAmount(e.target.value)} />
                      <Input placeholder="Transaction / Registration Ref" value={acqRef} onChange={(e) => setAcqRef(e.target.value)} />
                    </div>
                    <Button
                      size="sm"
                      disabled={actionBusy || !acqOwner.trim() || !acqAmount}
                      onClick={async () => {
                        setActionBusy(true);
                        try {
                          await platformApi.assets.createAcquisition({
                            asset: profile.id,
                            property_title: profile.title,
                            category_group: profile.category_group,
                            location: profile.location,
                            previous_owner_name: acqOwner.trim(),
                            purchase_date: acqDate,
                            purchase_amount: acqAmount,
                            transaction_reference: acqRef.trim(),
                          });
                          setAcqOwner('');
                          setAcqAmount('');
                          setAcqRef('');
                          notify('Acquisition Added', 'Record added (pending verification).', 'success');
                          await refreshProfile(profile.id);
                        } catch (err) {
                          notify('Error', (err as ApiError)?.message || 'Failed to add acquisition.', 'error');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                    >
                      Save Acquisition
                    </Button>
                  </div>
                )}
              </div>
            )}

            {profileTab === 'valuations' && (
              <div className="space-y-3">
                {profile.valuations.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No valuation history yet.</p>
                ) : (
                  profile.valuations.map((v) => (
                    <div key={v.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-xs">
                      <div>
                        <p className="font-semibold text-primary">{formatCurrency(v.valuation_amount)}</p>
                        <p className="text-muted-foreground">{formatDate(v.valuation_date)} • {v.valuation_type} • {v.valuation_source || 'Internal'}</p>
                        {v.remarks && <p className="mt-0.5">{v.remarks}</p>}
                      </div>
                      <Badge variant="outline">Recorded</Badge>
                    </div>
                  ))
                )}
                {canManage && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold">Add Valuation Record (preserves history)</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input type="number" placeholder="Valuation Amount (₹) *" value={valAmount} onChange={(e) => setValAmount(e.target.value)} />
                      <Input type="date" value={valDate} onChange={(e) => setValDate(e.target.value)} />
                      <Select value={valType} onChange={(e) => setValType(e.target.value)}>
                        <option value="market">Market Valuation</option>
                        <option value="internal">Internal Assessment</option>
                        <option value="bank">Bank Appraisal</option>
                        <option value="tax">Tax Assessment</option>
                        <option value="insurance">Insurance Valuation</option>
                      </Select>
                      <Input placeholder="Valuer Details" value={valSource} onChange={(e) => setValSource(e.target.value)} />
                      <Input placeholder="Remarks" className="sm:col-span-2" value={valRemarks} onChange={(e) => setValRemarks(e.target.value)} />
                    </div>
                    <Button
                      size="sm"
                      disabled={actionBusy || !valAmount}
                      onClick={async () => {
                        setActionBusy(true);
                        try {
                          await platformApi.assets.createValuation({
                            asset: profile.id,
                            valuation_amount: valAmount,
                            valuation_date: valDate,
                            valuation_type: valType,
                            valuation_source: valSource,
                            remarks: valRemarks,
                          });
                          setValAmount('');
                          setValSource('');
                          setValRemarks('');
                          notify('Valuation Added', 'History updated and current value recalculated.', 'success');
                          await refreshProfile(profile.id);
                        } catch (err) {
                          notify('Error', (err as ApiError)?.message || 'Failed to add valuation.', 'error');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                    >
                      Save Valuation
                    </Button>
                  </div>
                )}
              </div>
            )}

            {profileTab === 'documents' && (
              <div className="space-y-3">
                {profile.documents.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No documents uploaded yet.</p>
                ) : (
                  profile.documents.map((d) => (
                    <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-semibold">{d.title}</p>
                          <p className="text-muted-foreground capitalize">{d.document_type.replace(/_/g, ' ')} • {formatDate(d.created_at)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge label={d.verification_status} tone={STATUS_TONE[d.verification_status] ?? 'neutral'} />
                        {canApprove && d.verification_status !== 'verified' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionBusy}
                            onClick={async () => {
                              setActionBusy(true);
                              try {
                                await platformApi.assets.verifyDocument(d.id, 'verified');
                                notify('Document Verified', `${d.title} marked verified.`, 'success');
                                await refreshProfile(profile.id);
                              } catch (err) {
                                notify('Error', (err as ApiError)?.message || 'Failed to verify.', 'error');
                              } finally {
                                setActionBusy(false);
                              }
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verify
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
                {canManage && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold">Upload Property Document</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input placeholder="Document Title *" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
                      <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                        <option value="ownership_deed">Ownership Document</option>
                        <option value="purchase_agreement">Purchase Agreement</option>
                        <option value="tax_document">Tax Receipt</option>
                        <option value="approval_permit">Approval / Permit</option>
                        <option value="valuation_report">Valuation Report</option>
                        <option value="other">Other</option>
                      </Select>
                      <Input type="file" className="sm:col-span-2" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} />
                    </div>
                    <Button
                      size="sm"
                      disabled={actionBusy || !docFile || !docTitle.trim()}
                      onClick={async () => {
                        if (!docFile) return;
                        setActionBusy(true);
                        try {
                          const fd = new FormData();
                          fd.append('asset', String(profile.id));
                          fd.append('document_type', docType);
                          fd.append('title', docTitle.trim());
                          fd.append('file', docFile);
                          await platformApi.assets.uploadDocument(fd);
                          setDocTitle('');
                          setDocFile(null);
                          notify('Document Uploaded', 'Document attached to this asset.', 'success');
                          await refreshProfile(profile.id);
                        } catch (err) {
                          notify('Error', (err as ApiError)?.message || 'Upload failed.', 'error');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload
                    </Button>
                  </div>
                )}
              </div>
            )}

            {(profileTab === 'maintenance' || profileTab === 'expenses') && (
              <div className="space-y-3">
                {profileTab === 'expenses' && (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-border bg-success-soft/40 p-3">
                      <p className="text-muted-foreground">Paid Expenses</p>
                      <p className="font-display text-lg font-bold text-success">{formatCurrency(expensesTotal.paid)}</p>
                    </div>
                    <div className="rounded-lg border border-border bg-warning-soft/40 p-3">
                      <p className="text-muted-foreground">Pending / Unpaid Bills</p>
                      <p className="font-display text-lg font-bold text-warning">{formatCurrency(expensesTotal.pending)}</p>
                    </div>
                  </div>
                )}

                {profile.maintenance_records.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No maintenance or expense records yet.</p>
                ) : (
                  profile.maintenance_records.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs">
                      <div>
                        <p className="font-semibold">{m.reference_number} — {m.title}</p>
                        <p className="text-muted-foreground">
                          {m.expense_category} • Vendor: {m.vendor_name || '—'} • {formatCurrency(m.amount)}
                          {m.scheduled_date ? ` • Scheduled: ${formatDate(m.scheduled_date)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge label={m.maintenance_status.replace(/_/g, ' ')} tone={STATUS_TONE[m.maintenance_status] ?? 'neutral'} />
                        <StatusBadge label={`Pay: ${m.payment_status}`} tone={STATUS_TONE[m.payment_status] ?? 'neutral'} />
                        {canApprove && m.payment_status !== 'paid' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionBusy}
                            onClick={async () => {
                              setActionBusy(true);
                              try {
                                await platformApi.assets.updateMaintenance(m.id, { payment_status: 'paid' });
                                notify('Marked Paid', `${m.reference_number} marked Paid & ready for Division 07 Finance sync.`, 'success');
                                await refreshProfile(profile.id);
                              } catch (err) {
                                notify('Error', (err as ApiError)?.message || 'Failed.', 'error');
                              } finally {
                                setActionBusy(false);
                              }
                            }}
                          >
                            Mark Paid
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {canManage && (
                  <div className="space-y-2 rounded-lg border border-border p-3">
                    <p className="text-xs font-semibold">Add {profileTab === 'expenses' ? 'Expense' : 'Maintenance'} Record</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input placeholder="Title / Description *" value={mTitle} onChange={(e) => setMTitle(e.target.value)} />
                      <Input placeholder="Category" value={mCategory} onChange={(e) => setMCategory(e.target.value)} />
                      <Input placeholder="Vendor Details" value={mVendor} onChange={(e) => setMVendor(e.target.value)} />
                      <Input type="number" min={0} placeholder="Amount (₹)" value={mAmount} onChange={(e) => setMAmount(e.target.value)} />
                      <Input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} />
                      <Select value={mPayStatus} onChange={(e) => setMPayStatus(e.target.value)}>
                        <option value="pending">Pending (Unpaid)</option>
                        <option value="approved">Approved</option>
                        <option value="paid">Paid</option>
                      </Select>
                      <Select value={mStatus} onChange={(e) => setMStatus(e.target.value)}>
                        <option value="requested">Requested</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </Select>
                    </div>
                    <Button
                      size="sm"
                      disabled={actionBusy || !mTitle.trim()}
                      onClick={async () => {
                        setActionBusy(true);
                        try {
                          await platformApi.assets.createMaintenance({
                            asset: profile.id,
                            title: mTitle.trim(),
                            expense_category: mCategory,
                            vendor_name: mVendor.trim(),
                            amount: mAmount || '0.00',
                            payment_status: mPayStatus,
                            maintenance_status: mStatus,
                            scheduled_date: mDate || null,
                          });
                          setMTitle('');
                          setMVendor('');
                          setMAmount('');
                          notify('Record Added', 'Saved under this asset (history preserved).', 'success');
                          await refreshProfile(profile.id);
                        } catch (err) {
                          notify('Error', (err as ApiError)?.message || 'Failed to save record.', 'error');
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                    >
                      Save Record
                    </Button>
                  </div>
                )}
              </div>
            )}

            {profileTab === 'history' && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <History className="h-4 w-4" />
                  Audit &amp; Activity History
                </p>
                {profile.status_history.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No activity recorded yet.</p>
                ) : (
                  profile.status_history.map((h) => (
                    <div key={h.id} className="rounded-lg border border-border p-2.5 text-xs">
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
            )}
          </div>
        )}
      </Modal>
    </DivisionShell>
  );
}
