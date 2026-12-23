import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { ToastContainer } from '@/components/common/ToastContainer';
import { BUSINESS_DIVISIONS } from '@/constants/divisions';
import { WORKSPACE_NAV_ITEMS } from '@/constants/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setMobileSidebarOpen, toggleSidebarCollapsed } from '@/store/slices/uiSlice';
import { cn } from '@/utils/cn';
import { getInitials } from '@/utils/format';
import { canAccessDivision, hasAnyRole } from '@/utils/permissions';

export function DashboardLayout() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const { auth, logout } = useAuth();
  const { items: notificationItems, unreadCount, markRead, markAllRead } = useNotifications();
  const { sidebarCollapsed, mobileSidebarOpen } = useAppSelector((state) => state.ui);

  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [expandedDivisions, setExpandedDivisions] = useState<Record<string, boolean>>({});

  const canManageRbac =
    auth.userCategory === 'platform_owner' || auth.userCategory === 'company_admin';

  const visibleWorkspaces = useMemo(
    () => WORKSPACE_NAV_ITEMS.filter((item) => hasAnyRole(auth.userCategory, item.allowedCategories)),
    [auth.userCategory]
  );

  const visibleDivisions = useMemo(() => {
    const isFullScope =
      auth.userCategory === 'platform_owner' ||
      auth.userCategory === 'company_admin' ||
      auth.permissionCodes.includes('*');

    return BUSINESS_DIVISIONS.filter(
      (div) => hasAnyRole(auth.userCategory, div.allowedCategories) && canAccessDivision(auth, div.id)
    ).map((div) => {
      const authorizedSubsections = isFullScope
        ? div.subsections
        : div.subsections.filter((sub) => auth.assignedSubsections.includes(sub.id));
      return { ...div, authorizedSubsections };
    });
  }, [auth]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const entries: { label: string; sub: string; path: string }[] = [
      ...visibleWorkspaces.map((w) => ({ label: w.label, sub: 'Dashboard', path: w.path })),
      ...visibleDivisions.map((d) => ({
        label: `${d.order}. ${d.shortName}`,
        sub: d.name,
        path: d.path,
      })),
      { label: 'My Profile', sub: 'Account', path: ROUTE_PATHS.DASHBOARD_PROFILE },
      { label: 'Workspace Settings', sub: 'Preferences', path: ROUTE_PATHS.DASHBOARD_SETTINGS },
      ...(canManageRbac
        ? [
            {
              label: 'Roles & Permissions',
              sub: 'RBAC Management',
              path: ROUTE_PATHS.DASHBOARD_PERMISSIONS,
            },
          ]
        : []),
    ];
    return entries.filter(
      (e) => e.label.toLowerCase().includes(q) || e.sub.toLowerCase().includes(q)
    );
  }, [searchQuery, visibleWorkspaces, visibleDivisions, canManageRbac]);

  const pathSegments = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = [
    { label: 'Public Site', path: ROUTE_PATHS.HOME },
    ...pathSegments.map((seg, idx) => ({
      label: seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      path: idx < pathSegments.length - 1 ? `/${pathSegments.slice(0, idx + 1).join('/')}` : undefined,
    })),
  ];

  const toggleDivisionExpand = (id: string) => {
    setExpandedDivisions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const sidebarNav = (
    <div className="flex h-full flex-col bg-[#0C2136] text-slate-300">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <Link to={ROUTE_PATHS.HOME}>
          <BrandLogo variant="light" compact={sidebarCollapsed} />
        </Link>
        <button
          type="button"
          onClick={() => dispatch(toggleSidebarCollapsed())}
          aria-label="Toggle sidebar width"
          className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white lg:inline-flex"
        >
          {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => dispatch(setMobileSidebarOpen(false))}
          aria-label="Close navigation"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-300 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Organization / Identity Pill */}
      {!sidebarCollapsed && (
        <div className="border-b border-white/10 px-4 py-3">
          <p className="truncate text-xs font-semibold text-white">
            {auth.organizationName ?? 'Keystone Platform'}
          </p>
          <p className="truncate text-[11px] text-slate-400">{auth.role}</p>
        </div>
      )}

      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {/* Dashboards */}
        <div>
          {!sidebarCollapsed && (
            <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Dashboards
            </p>
          )}
          <div className="space-y-1">
            {visibleWorkspaces.map((item) => (
              <NavLink
                key={item.id}
                to={item.path}
                onClick={() => dispatch(setMobileSidebarOpen(false))}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#B47B38]/25 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  )
                }
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </div>
        </div>

        {/* Dynamic Authorized Divisions & Subsections */}
        {visibleDivisions.length > 0 && (
          <div>
            {!sidebarCollapsed && (
              <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Authorized Divisions ({visibleDivisions.length})
              </p>
            )}
            <div className="space-y-1">
              {visibleDivisions.map((div) => {
                const hasSubs = div.authorizedSubsections.length > 0 && !sidebarCollapsed;
                const isExpanded = Boolean(expandedDivisions[div.id]);
                return (
                  <div key={div.id}>
                    <div className="flex items-center">
                      <NavLink
                        to={div.path}
                        onClick={() => dispatch(setMobileSidebarOpen(false))}
                        className={({ isActive }) =>
                          cn(
                            'flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-[#B47B38]/25 text-white'
                              : 'text-slate-300 hover:bg-white/10 hover:text-white'
                          )
                        }
                      >
                        <span className="w-4 shrink-0 text-center font-mono text-[11px] text-slate-400">
                          {div.order}
                        </span>
                        {!sidebarCollapsed && <span className="truncate">{div.shortName}</span>}
                      </NavLink>
                      {hasSubs && (
                        <button
                          type="button"
                          onClick={() => toggleDivisionExpand(div.id)}
                          aria-label={`Toggle ${div.shortName} subsections`}
                          className="ml-0.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          <ChevronDown
                            className={cn('h-3.5 w-3.5 transition-transform', isExpanded && 'rotate-180')}
                          />
                        </button>
                      )}
                    </div>

                    {hasSubs && isExpanded && (
                      <div className="mt-0.5 ml-6 space-y-0.5 border-l border-white/10 pl-3">
                        {div.authorizedSubsections.map((sub) => (
                          <Link
                            key={sub.id}
                            to={`${div.path}?subsection=${sub.id}`}
                            onClick={() => dispatch(setMobileSidebarOpen(false))}
                            className="block rounded px-2 py-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Access & Account */}
        <div>
          {!sidebarCollapsed && (
            <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Account & Access
            </p>
          )}
          <div className="space-y-1">
            {canManageRbac && (
              <NavLink
                to={ROUTE_PATHS.DASHBOARD_PERMISSIONS}
                onClick={() => dispatch(setMobileSidebarOpen(false))}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#B47B38]/25 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  )
                }
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-secondary" />
                {!sidebarCollapsed && <span>Roles & Permissions</span>}
              </NavLink>
            )}
            <NavLink
              to={ROUTE_PATHS.DASHBOARD_PROFILE}
              onClick={() => dispatch(setMobileSidebarOpen(false))}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#B47B38]/25 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                )
              }
            >
              <User className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Profile</span>}
            </NavLink>
            <NavLink
              to={ROUTE_PATHS.DASHBOARD_SETTINGS}
              onClick={() => dispatch(setMobileSidebarOpen(false))}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#B47B38]/25 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                )
              }
            >
              <Settings className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Settings</span>}
            </NavLink>
          </div>
        </div>
      </div>

      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          to={ROUTE_PATHS.HOME}
          className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <Home className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Public Website</span>}
        </Link>
        <button
          type="button"
          onClick={logout}
          className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-rose-300 hover:bg-white/10 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border transition-all lg:block',
          sidebarCollapsed ? 'w-[4.5rem]' : 'w-64'
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarNav}</div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-slate-900/50 lg:hidden"
          onClick={() => dispatch(setMobileSidebarOpen(false))}
        >
          <div className="h-full w-72 max-w-[85vw]" onClick={(e) => e.stopPropagation()}>
            {sidebarNav}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => dispatch(setMobileSidebarOpen(true))}
              aria-label="Open sidebar"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Topbar Quick Search */}
            <div className="relative hidden w-full max-w-xs sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to authorized division..."
                aria-label="Search authorized divisions"
                className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              {searchResults.length > 0 && (
                <div className="absolute top-10 left-0 z-40 w-full rounded-lg border border-border bg-surface p-1.5 shadow-lg">
                  {searchResults.slice(0, 6).map((res) => (
                    <button
                      key={res.path + res.label}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigate(res.path);
                      }}
                      className="flex w-full cursor-pointer flex-col rounded-md px-2.5 py-1.5 text-left hover:bg-muted"
                    >
                      <span className="text-xs font-semibold text-foreground">{res.label}</span>
                      <span className="text-[11px] text-muted-foreground">{res.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Controls: Notifications Popover + Profile Dropdown */}
          <div className="flex items-center gap-2.5">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="Toggle notifications"
                className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-surface p-3 shadow-lg">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-foreground">Notifications</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        <CheckCheck className="h-3 w-3" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notificationItems.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markRead(n.id)}
                        className={cn(
                          'w-full cursor-pointer rounded-lg border p-2.5 text-left text-xs',
                          n.read
                            ? 'border-border bg-background opacity-75'
                            : 'border-primary/30 bg-primary-soft/30'
                        )}
                      >
                        <p className="font-semibold text-foreground">{n.title}</p>
                        <p className="mt-0.5 text-muted-foreground">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label="Open profile menu"
                className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-2.5 py-1.5 hover:bg-muted"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {getInitials(auth.userName ?? 'US')}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold leading-none text-foreground">
                    {auth.userName ?? 'Signed-In User'}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-none text-muted-foreground">
                    {auth.role}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
                  <div className="border-b border-border px-2.5 py-2">
                    <p className="truncate text-xs font-semibold text-foreground">{auth.userName}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{auth.email}</p>
                  </div>
                  <Link
                    to={ROUTE_PATHS.DASHBOARD_PROFILE}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs text-foreground hover:bg-muted"
                  >
                    <User className="h-3.5 w-3.5 text-primary" />
                    My Profile
                  </Link>
                  <Link
                    to={ROUTE_PATHS.DASHBOARD_SETTINGS}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs text-foreground hover:bg-muted"
                  >
                    <Settings className="h-3.5 w-3.5 text-primary" />
                    Workspace Settings
                  </Link>
                  {canManageRbac && (
                    <Link
                      to={ROUTE_PATHS.DASHBOARD_PERMISSIONS}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs text-foreground hover:bg-muted"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-secondary" />
                      Roles & Permissions
                    </Link>
                  )}
                  <Link
                    to={ROUTE_PATHS.HOME}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs text-foreground hover:bg-muted"
                  >
                    <Home className="h-3.5 w-3.5 text-muted-foreground" />
                    Public Website
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-md border-t border-border px-2.5 py-2 text-xs font-medium text-destructive hover:bg-destructive-soft"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="border-b border-border bg-surface/60 px-4 py-2.5 sm:px-6">
          <Breadcrumbs items={breadcrumbs} />
        </div>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
