import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Edit3,
  Eye,
  History,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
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
import { formatCurrency, formatDate } from '@/utils/format';

interface OccupancyHistoryItem {
  id: number;
  action: string;
  previous_status: string;
  new_status: string;
  tenant_name: string;
  tenant_phone: string;
  tenant_email: string;
  start_date: string | null;
  end_date: string | null;
  agreed_monthly_rent: string | null;
  deposit_received: string | null;
  agreement_reference: string;
  remarks: string;
  performed_by_email?: string;
  created_at: string;
}

interface RentalPropertyItem {
  id: number;
  reference_number: string;
  is_company_owned: boolean;
  title: string;
  category_group: string;
  location: string;
  address: string;
  city: string;
  description: string;
  area_size: string;
  monthly_rent: string;
  security_deposit: string;
  available_date: string | null;
  rental_terms: string;
  remarks: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  ownership_details: string;
  rental_status: 'available' | 'occupied' | string;
  current_tenant_name: string;
  current_tenant_phone: string;
  current_tenant_email: string;
  occupancy_start_date: string | null;
  occupancy_end_date: string | null;
  agreed_monthly_rent: string | null;
  deposit_received: string | null;
  agreement_reference: string;
  occupancy_remarks: string;
  occupied_by_staff_email?: string;
  occupied_at?: string | null;
  occupancy_history: OccupancyHistoryItem[];
  created_at: string;
}

export function Division04RentalsPage() {
  const { auth } = useAuth();
  const { notify } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('subsection') === 'occupied' ? 'occupied' : 'available';
  const [activeTab, setActiveTab] = useState<'available' | 'occupied'>(initialTab);

  const [properties, setProperties] = useState<RentalPropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const canManage =
    auth.userCategory === 'company_admin' || auth.userCategory === 'company_employee';

  // Add / Edit Rental Property Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RentalPropertyItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [fTitle, setFTitle] = useState('');
  const [fType, setFType] = useState('residential');
  const [fLocation, setFLocation] = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fCity, setFCity] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fArea, setFArea] = useState('');
  const [fOwnerName, setFOwnerName] = useState('');
  const [fOwnerPhone, setFOwnerPhone] = useState('');
  const [fOwnerEmail, setFOwnerEmail] = useState('');
  const [fCompanyOwned, setFCompanyOwned] = useState('true');
  const [fRent, setFRent] = useState('');
  const [fDeposit, setFDeposit] = useState('');
  const [fAvailDate, setFAvailDate] = useState('');
  const [fTerms, setFTerms] = useState('');
  const [fRemarks, setFRemarks] = useState('');

  // Move to Occupied Modal
  const [occupyTarget, setOccupyTarget] = useState<RentalPropertyItem | null>(null);
  const [oName, setOName] = useState('');
  const [oPhone, setOPhone] = useState('');
  const [oEmail, setOEmail] = useState('');
  const [oStart, setOStart] = useState(new Date().toISOString().slice(0, 10));
  const [oEnd, setOEnd] = useState('');
  const [oRent, setORent] = useState('');
  const [oDeposit, setODeposit] = useState('');
  const [oAgrRef, setOAgrRef] = useState('');
  const [oDoc, setODoc] = useState<File | null>(null);
  const [oRemarks, setORemarks] = useState('');

  // Update Occupancy Modal
  const [editOccTarget, setEditOccTarget] = useState<RentalPropertyItem | null>(null);

  // Move Back to Available Modal
  const [vacateTarget, setVacateTarget] = useState<RentalPropertyItem | null>(null);
  const [vEndDate, setVEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [vRemarks, setVRemarks] = useState('');

  // Detail Profile Modal
  const [detailTarget, setDetailTarget] = useState<RentalPropertyItem | null>(null);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await platformApi.rentals.listProperties({ page_size: 200 });
      setProperties(Array.isArray(res) ? res : res?.results ?? []);
    } catch (err) {
      setError((err as ApiError)?.message || 'Unable to load rental properties from backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  const availableList = useMemo(
    () => properties.filter((p) => p.rental_status === 'available'),
    [properties]
  );
  const occupiedList = useMemo(
    () => properties.filter((p) => p.rental_status === 'occupied'),
    [properties]
  );

  const activeList = useMemo(() => {
    const base = activeTab === 'available' || !canManage ? availableList : occupiedList;
    return base
      .filter((p) => {
        if (typeFilter !== 'all' && p.category_group !== typeFilter) return false;
        if (cityFilter.trim() && !`${p.city} ${p.location}`.toLowerCase().includes(cityFilter.trim().toLowerCase())) {
          return false;
        }
        if (maxRent && Number(p.agreed_monthly_rent || p.monthly_rent) > Number(maxRent)) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = `${p.reference_number} ${p.title} ${p.location} ${p.city} ${p.owner_name} ${p.current_tenant_name} ${p.current_tenant_phone}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rent_asc') return Number(a.monthly_rent) - Number(b.monthly_rent);
        if (sortBy === 'rent_desc') return Number(b.monthly_rent) - Number(a.monthly_rent);
        return b.created_at.localeCompare(a.created_at);
      });
  }, [activeTab, canManage, availableList, occupiedList, typeFilter, cityFilter, maxRent, search, sortBy]);

  const pager = usePagination(activeList, 8);

  const openAddModal = () => {
    setEditing(null);
    setFTitle('');
    setFType('residential');
    setFLocation('');
    setFAddress('');
    setFCity('');
    setFDesc('');
    setFArea('');
    setFOwnerName('');
    setFOwnerPhone('');
    setFOwnerEmail('');
    setFCompanyOwned('true');
    setFRent('');
    setFDeposit('');
    setFAvailDate('');
    setFTerms('');
    setFRemarks('');
    setFormOpen(true);
  };

  const openEditModal = (p: RentalPropertyItem) => {
    setEditing(p);
    setFTitle(p.title);
    setFType(p.category_group);
    setFLocation(p.location);
    setFAddress(p.address || '');
    setFCity(p.city || '');
    setFDesc(p.description || '');
    setFArea(p.area_size || '');
    setFOwnerName(p.owner_name || '');
    setFOwnerPhone(p.owner_phone || '');
    setFOwnerEmail(p.owner_email || '');
    setFCompanyOwned(p.is_company_owned ? 'true' : 'false');
    setFRent(p.monthly_rent);
    setFDeposit(p.security_deposit || '');
    setFAvailDate(p.available_date || '');
    setFTerms(p.rental_terms || '');
    setFRemarks(p.remarks || '');
    setFormOpen(true);
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim() || !fLocation.trim() || !fRent) {
      notify('Validation Error', 'Property name, location, and monthly rent are required.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: fTitle.trim(),
        category_group: fType,
        location: fLocation.trim(),
        address: fAddress.trim(),
        city: fCity.trim(),
        description: fDesc.trim(),
        area_size: fArea.trim(),
        owner_name: fOwnerName.trim(),
        owner_phone: fOwnerPhone.trim(),
        owner_email: fOwnerEmail.trim(),
        is_company_owned: fCompanyOwned === 'true',
        monthly_rent: fRent,
        security_deposit: fDeposit || '0.00',
        available_date: fAvailDate || null,
        rental_terms: fTerms.trim(),
        remarks: fRemarks.trim(),
      };
      if (editing) {
        await platformApi.rentals.updateProperty(editing.id, payload);
        notify('Property Updated', `${editing.reference_number} updated.`, 'success');
      } else {
        const created = await platformApi.rentals.createProperty(payload);
        notify('Property Added', `${created.reference_number} added to Available Properties.`, 'success');
      }
      setFormOpen(false);
      await loadProperties();
    } catch (err) {
      notify('Save Failed', (err as ApiError)?.message || 'Unable to save property.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openOccupyModal = (p: RentalPropertyItem) => {
    setOccupyTarget(p);
    setOName('');
    setOPhone('');
    setOEmail('');
    setOStart(new Date().toISOString().slice(0, 10));
    setOEnd('');
    setORent(p.monthly_rent);
    setODeposit(p.security_deposit || '');
    setOAgrRef('');
    setODoc(null);
    setORemarks('');
  };

  const handleMoveToOccupied = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!occupyTarget || !oName.trim() || !oPhone.trim() || !oStart || !oRent) {
      notify('Validation Error', 'Tenant name, mobile, start date, and agreed rent are required.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('tenant_name', oName.trim());
      fd.append('tenant_phone', oPhone.trim());
      fd.append('tenant_email', oEmail.trim());
      fd.append('occupancy_start_date', oStart);
      if (oEnd) fd.append('occupancy_end_date', oEnd);
      fd.append('agreed_monthly_rent', oRent);
      if (oDeposit) fd.append('deposit_received', oDeposit);
      fd.append('agreement_reference', oAgrRef.trim());
      fd.append('occupancy_remarks', oRemarks.trim());
      if (oDoc) fd.append('agreement_document', oDoc);

      await platformApi.rentals.moveToOccupied(occupyTarget.id, fd);
      notify(
        'Moved to Occupied',
        `${occupyTarget.reference_number} is now in Occupied Properties.`,
        'success'
      );
      setOccupyTarget(null);
      await loadProperties();
    } catch (err) {
      notify('Action Failed', (err as ApiError)?.message || 'Unable to move property to Occupied.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEditOccModal = (p: RentalPropertyItem) => {
    setEditOccTarget(p);
    setOName(p.current_tenant_name);
    setOPhone(p.current_tenant_phone);
    setOEmail(p.current_tenant_email);
    setOStart(p.occupancy_start_date || new Date().toISOString().slice(0, 10));
    setOEnd(p.occupancy_end_date || '');
    setORent(p.agreed_monthly_rent || p.monthly_rent);
    setODeposit(p.deposit_received || '');
    setOAgrRef(p.agreement_reference || '');
    setORemarks(p.occupancy_remarks || '');
  };

  const handleUpdateOccupancy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOccTarget) return;
    setSaving(true);
    try {
      await platformApi.rentals.updateOccupancy(editOccTarget.id, {
        tenant_name: oName.trim(),
        tenant_phone: oPhone.trim(),
        tenant_email: oEmail.trim(),
        occupancy_start_date: oStart,
        occupancy_end_date: oEnd || null,
        agreed_monthly_rent: oRent,
        deposit_received: oDeposit || null,
        agreement_reference: oAgrRef.trim(),
        occupancy_remarks: oRemarks.trim(),
      });
      notify('Occupancy Updated', `${editOccTarget.reference_number} occupancy details saved.`, 'success');
      setEditOccTarget(null);
      await loadProperties();
    } catch (err) {
      notify('Update Failed', (err as ApiError)?.message || 'Unable to update occupancy.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMoveToAvailable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vacateTarget) return;
    setSaving(true);
    try {
      await platformApi.rentals.moveToAvailable(vacateTarget.id, {
        end_date: vEndDate,
        remarks: vRemarks.trim(),
      });
      notify(
        'Moved Back to Available',
        `${vacateTarget.reference_number} returned to Available Properties (previous occupancy preserved in history).`,
        'success'
      );
      setVacateTarget(null);
      await loadProperties();
    } catch (err) {
      notify('Action Failed', (err as ApiError)?.message || 'Unable to move property back to Available.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: RentalPropertyItem) => {
    if (!window.confirm(`Delete rental property ${p.reference_number} (${p.title})?`)) return;
    try {
      await platformApi.rentals.deleteProperty(p.id);
      notify('Property Deleted', `${p.reference_number} removed.`, 'info');
      await loadProperties();
    } catch (err) {
      notify('Delete Failed', (err as ApiError)?.message || 'Cannot delete property.', 'error');
    }
  };

  return (
    <DivisionShell
      divisionNumber="04"
      title="Rental & Lease Management"
      description="Simple rental status management: add rental properties, move them to Occupied when rented, and move them back to Available when occupancy ends (preserving history)."
      scopeLabel={auth.organizationName ?? 'Keystone Real Estate'}
      activeTab={activeTab}
      onTabChange={(id) => {
        const next = id === 'occupied' ? 'occupied' : 'available';
        setActiveTab(next);
        setSearchParams({ subsection: next });
        pager.setPage(1);
      }}
      tabs={
        canManage
          ? [
              { id: 'available', label: 'Available Properties', count: availableList.length },
              { id: 'occupied', label: 'Occupied Properties', count: occupiedList.length },
            ]
          : [{ id: 'available', label: 'Available Properties', count: availableList.length }]
      }
      headerActions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void loadProperties()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          {canManage && (
            <Button size="sm" onClick={openAddModal}>
              <Plus className="h-4 w-4" />
              Add Rental Property
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <KpiCard label="Total Rental Properties" value={properties.length} icon={<KeyRound className="h-4 w-4" />} />
          <KpiCard label="Available Properties" value={availableList.length} sublabel="Ready for rent" />
          <KpiCard label="Occupied Properties" value={occupiedList.length} sublabel="Currently rented" />
        </div>

        <Card>
          <CardHeader className="space-y-3">
            <div>
              <CardTitle>{activeTab === 'available' ? 'Available Properties' : 'Occupied Properties'}</CardTitle>
              <CardDescription>
                {activeTab === 'available'
                  ? 'Properties currently available for rent. Click Move to Occupied when rented.'
                  : 'Properties currently rented. Move back to Available once occupancy ends to preserve full history.'}
              </CardDescription>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    pager.setPage(1);
                  }}
                  placeholder="Search ID, name, location, owner, tenant..."
                  className="pl-9"
                />
              </div>
              <Select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); pager.setPage(1); }}>
                <option value="all">All Types</option>
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="land_plots">Land &amp; Plots</option>
                <option value="industrial">Industrial</option>
                <option value="agricultural">Agricultural</option>
              </Select>
              <Input
                value={cityFilter}
                onChange={(e) => { setCityFilter(e.target.value); pager.setPage(1); }}
                placeholder="City / Location"
              />
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={maxRent}
                  onChange={(e) => { setMaxRent(e.target.value); pager.setPage(1); }}
                  placeholder="Max ₹/mo"
                />
                <Select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="newest">Newest</option>
                  <option value="rent_asc">Rent ↑</option>
                  <option value="rent_desc">Rent ↓</option>
                </Select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {loading ? (
              <LoadingIndicator label="Loading rental properties from MySQL..." />
            ) : error ? (
              <ErrorState title="Unable to Load Rentals" description={error} />
            ) : pager.paginatedItems.length === 0 ? (
              <EmptyState
                title={activeTab === 'available' ? 'No available rental properties' : 'No occupied rental properties'}
                description={
                  activeTab === 'available'
                    ? 'Click Add Rental Property to register a property for rent.'
                    : 'Move an Available property to Occupied to see it listed here.'
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2.5 pr-3">Property ID</th>
                      <th className="py-2.5 pr-3">Property Name</th>
                      <th className="py-2.5 pr-3">Location</th>
                      {canManage && <th className="py-2.5 pr-3">Owner</th>}
                      {activeTab === 'occupied' && <th className="py-2.5 pr-3">Tenant</th>}
                      <th className="py-2.5 pr-3">Monthly Rent (₹)</th>
                      <th className="py-2.5 pr-3">{activeTab === 'available' ? 'Available From' : 'Lease Period'}</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pager.paginatedItems.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/40">
                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-primary">
                          {p.reference_number}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-foreground">{p.title}</p>
                          <Badge variant="outline" className="mt-0.5 capitalize text-[10px]">
                            {p.category_group.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="py-3 pr-3 text-xs">
                          <p>{p.location}</p>
                          {p.city && <p className="text-muted-foreground">{p.city}</p>}
                        </td>
                        {canManage && (
                          <td className="py-3 pr-3 text-xs">
                            <p>{p.owner_name || (p.is_company_owned ? 'Keystone (Company)' : '—')}</p>
                            <p className="text-muted-foreground">{p.is_company_owned ? 'Company-owned' : 'Third-party'}</p>
                          </td>
                        )}
                        {activeTab === 'occupied' && (
                          <td className="py-3 pr-3 text-xs">
                            <p className="font-semibold text-foreground">{p.current_tenant_name}</p>
                            <p className="text-muted-foreground">{p.current_tenant_phone}</p>
                          </td>
                        )}
                        <td className="py-3 pr-3 font-semibold text-primary tabular-nums text-xs">
                          {formatCurrency(activeTab === 'occupied' && p.agreed_monthly_rent ? p.agreed_monthly_rent : p.monthly_rent)}
                        </td>
                        <td className="py-3 pr-3 text-xs text-muted-foreground">
                          {activeTab === 'available'
                            ? p.available_date ? formatDate(p.available_date) : 'Immediate'
                            : `${p.occupancy_start_date ? formatDate(p.occupancy_start_date) : '—'} → ${p.occupancy_end_date ? formatDate(p.occupancy_end_date) : 'Ongoing'}`}
                        </td>
                        <td className="py-3 pr-3">
                          <StatusBadge
                            label={p.rental_status}
                            tone={p.rental_status === 'available' ? 'success' : 'info'}
                          />
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => setDetailTarget(p)}>
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {canManage && activeTab === 'available' && (
                              <>
                                <Button size="sm" onClick={() => openOccupyModal(p)}>
                                  <ArrowRightLeft className="h-3.5 w-3.5" />
                                  Move to Occupied
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => openEditModal(p)} aria-label="Edit">
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => void handleDelete(p)} aria-label="Delete">
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </>
                            )}
                            {canManage && activeTab === 'occupied' && (
                              <>
                                <Button size="sm" variant="outline" onClick={() => openEditOccModal(p)}>
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Update
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setVacateTarget(p);
                                    setVEndDate(new Date().toISOString().slice(0, 10));
                                    setVRemarks('');
                                  }}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Move to Available
                                </Button>
                              </>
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
              page={pager.page}
              totalPages={pager.totalPages}
              totalItems={pager.totalItems}
              pageSize={pager.pageSize}
              onPageChange={pager.setPage}
            />
          </CardContent>
        </Card>
      </div>

      {/* Add / Edit Rental Property Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Rental Property — ${editing.reference_number}` : 'Add New Rental Property'}
        description="Default status is Available. Unique Property ID is generated automatically."
      >
        <form onSubmit={handleSaveProperty} className="max-h-[75vh] space-y-3 overflow-y-auto pr-1 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>Property Name *</Label>
              <Input value={fTitle} onChange={(e) => setFTitle(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Property Type</Label>
              <Select value={fType} onChange={(e) => setFType(e.target.value)}>
                <option value="residential">Residential / Apartment / House</option>
                <option value="commercial">Commercial / Office / Shop</option>
                <option value="land_plots">Land &amp; Plots</option>
                <option value="industrial">Industrial</option>
                <option value="agricultural">Agricultural</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Area / Size</Label>
              <Input value={fArea} onChange={(e) => setFArea(e.target.value)} placeholder="e.g. 1450 sq ft" />
            </div>
            <div className="space-y-1">
              <Label>Location *</Label>
              <Input value={fLocation} onChange={(e) => setFLocation(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>City</Label>
              <Input value={fCity} onChange={(e) => setFCity(e.target.value)} placeholder="Ernakulam" />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Full Address</Label>
              <Input value={fAddress} onChange={(e) => setFAddress(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Current Owner Name</Label>
              <Input value={fOwnerName} onChange={(e) => setFOwnerName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Owner Contact</Label>
              <Input value={fOwnerPhone} onChange={(e) => setFOwnerPhone(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Owner Email</Label>
              <Input type="email" value={fOwnerEmail} onChange={(e) => setFOwnerEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Ownership Type</Label>
              <Select value={fCompanyOwned} onChange={(e) => setFCompanyOwned(e.target.value)}>
                <option value="true">Company-owned</option>
                <option value="false">Third-party-owned</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Expected Monthly Rent (₹) *</Label>
              <Input type="number" min={0} value={fRent} onChange={(e) => setFRent(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Security Deposit (₹)</Label>
              <Input type="number" min={0} value={fDeposit} onChange={(e) => setFDeposit(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Available From</Label>
              <Input type="date" value={fAvailDate} onChange={(e) => setFAvailDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Rental Terms / Description</Label>
            <Textarea rows={2} value={fTerms} onChange={(e) => setFTerms(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Rental Property'}</Button>
          </div>
        </form>
      </Modal>

      {/* Move to Occupied Modal */}
      <Modal
        open={Boolean(occupyTarget)}
        onClose={() => setOccupyTarget(null)}
        title={occupyTarget ? `Move to Occupied — ${occupyTarget.reference_number}` : 'Move to Occupied'}
        description="Moves this exact property record from Available Properties to Occupied Properties."
      >
        <form onSubmit={handleMoveToOccupied} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Tenant Name *</Label>
              <Input value={oName} onChange={(e) => setOName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Tenant Mobile *</Label>
              <Input value={oPhone} onChange={(e) => setOPhone(e.target.value)} placeholder="+91 98765 43210" required />
            </div>
            <div className="space-y-1">
              <Label>Tenant Email</Label>
              <Input type="email" value={oEmail} onChange={(e) => setOEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Agreement Reference</Label>
              <Input value={oAgrRef} onChange={(e) => setOAgrRef(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Rental Start Date *</Label>
              <Input type="date" value={oStart} onChange={(e) => setOStart(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Rental End Date</Label>
              <Input type="date" value={oEnd} onChange={(e) => setOEnd(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Agreed Monthly Rent (₹) *</Label>
              <Input type="number" min={0} value={oRent} onChange={(e) => setORent(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Security Deposit Received (₹)</Label>
              <Input type="number" min={0} value={oDeposit} onChange={(e) => setODeposit(e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Rental Agreement Upload (Optional)</Label>
              <Input type="file" onChange={(e) => setODoc(e.target.files?.[0] ?? null)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Additional Remarks</Label>
            <Textarea rows={2} value={oRemarks} onChange={(e) => setORemarks(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOccupyTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Processing...' : 'Confirm & Move to Occupied'}</Button>
          </div>
        </form>
      </Modal>

      {/* Update Occupancy Modal */}
      <Modal
        open={Boolean(editOccTarget)}
        onClose={() => setEditOccTarget(null)}
        title={editOccTarget ? `Update Occupancy — ${editOccTarget.reference_number}` : 'Update Occupancy'}
      >
        <form onSubmit={handleUpdateOccupancy} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label>Tenant Name</Label><Input value={oName} onChange={(e) => setOName(e.target.value)} required /></div>
            <div className="space-y-1"><Label>Tenant Mobile</Label><Input value={oPhone} onChange={(e) => setOPhone(e.target.value)} required /></div>
            <div className="space-y-1"><Label>Tenant Email</Label><Input type="email" value={oEmail} onChange={(e) => setOEmail(e.target.value)} /></div>
            <div className="space-y-1"><Label>Agreed Rent (₹)</Label><Input type="number" value={oRent} onChange={(e) => setORent(e.target.value)} required /></div>
            <div className="space-y-1"><Label>End Date</Label><Input type="date" value={oEnd} onChange={(e) => setOEnd(e.target.value)} /></div>
            <div className="space-y-1"><Label>Agreement Ref</Label><Input value={oAgrRef} onChange={(e) => setOAgrRef(e.target.value)} /></div>
          </div>
          <Textarea rows={2} value={oRemarks} onChange={(e) => setORemarks(e.target.value)} placeholder="Remarks..." />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditOccTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Occupancy'}</Button>
          </div>
        </form>
      </Modal>

      {/* Move Back to Available Confirmation Modal */}
      <Modal
        open={Boolean(vacateTarget)}
        onClose={() => setVacateTarget(null)}
        title={vacateTarget ? `Move Back to Available — ${vacateTarget.reference_number}` : 'Move to Available'}
        description="Previous tenant and occupancy details will be preserved safely in Occupancy History."
      >
        <form onSubmit={handleMoveToAvailable} className="space-y-3 text-sm">
          <div className="space-y-1">
            <Label>Occupancy End Date *</Label>
            <Input type="date" value={vEndDate} onChange={(e) => setVEndDate(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label>Closing Remarks</Label>
            <Textarea rows={2} value={vRemarks} onChange={(e) => setVRemarks(e.target.value)} placeholder="Reason / handover notes..." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setVacateTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Processing...' : 'Confirm & Return to Available'}</Button>
          </div>
        </form>
      </Modal>

      {/* Central Property Details & Occupancy History Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detailTarget ? `${detailTarget.reference_number} — ${detailTarget.title}` : 'Property Details'}
      >
        {detailTarget && (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <div><p className="text-muted-foreground">Status</p><StatusBadge label={detailTarget.rental_status} tone={detailTarget.rental_status === 'available' ? 'success' : 'info'} /></div>
              <div><p className="text-muted-foreground">Monthly Rent</p><p className="font-semibold text-primary">{formatCurrency(detailTarget.agreed_monthly_rent || detailTarget.monthly_rent)}</p></div>
              <div><p className="text-muted-foreground">Location</p><p>{detailTarget.location} {detailTarget.city ? `(${detailTarget.city})` : ''}</p></div>
              <div><p className="text-muted-foreground">Owner</p><p>{detailTarget.owner_name || (detailTarget.is_company_owned ? 'Keystone (Company)' : '—')}</p></div>
              {detailTarget.rental_status === 'occupied' && (
                <>
                  <div><p className="text-muted-foreground">Current Tenant</p><p className="font-semibold">{detailTarget.current_tenant_name} ({detailTarget.current_tenant_phone})</p></div>
                  <div><p className="text-muted-foreground">Agreement Ref</p><p>{detailTarget.agreement_reference || '—'}</p></div>
                </>
              )}
            </div>

            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <History className="h-4 w-4" />
                Status &amp; Occupancy History
              </p>
              {detailTarget.occupancy_history?.length === 0 ? (
                <p className="text-xs text-muted-foreground">No status history recorded.</p>
              ) : (
                detailTarget.occupancy_history.map((h) => (
                  <div key={h.id} className="rounded border border-border bg-background p-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{h.action.replace(/_/g, ' ')}</span>
                      <span className="text-muted-foreground">{formatDate(h.created_at)}</span>
                    </div>
                    {h.tenant_name && (
                      <p className="text-foreground">
                        Tenant: {h.tenant_name} ({h.tenant_phone}) • {h.agreed_monthly_rent ? formatCurrency(h.agreed_monthly_rent) : ''}
                      </p>
                    )}
                    {h.remarks && <p className="text-muted-foreground">{h.remarks}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </DivisionShell>
  );
}
