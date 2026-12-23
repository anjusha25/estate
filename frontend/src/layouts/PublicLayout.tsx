import { useState } from 'react';
import { Heart, LayoutDashboard, LogOut, Mail, MapPin, Menu, Phone, UserPlus, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { ToastContainer } from '@/components/common/ToastContainer';
import { Button } from '@/components/ui/button';
import { PUBLIC_NAV_ITEMS } from '@/constants/navigation';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppSelector } from '@/store/hooks';
import { cn } from '@/utils/cn';
import { getInitials } from '@/utils/format';

export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const favouriteCount = useAppSelector((state) => state.marketplace.favouritePropertyIds.length);
  const { auth, logout, dashboardPath } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header (relative document flow) */}
      <header className="relative z-40 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to={ROUTE_PATHS.HOME} onClick={() => setMobileMenuOpen(false)}>
            <BrandLogo showTagline />
          </Link>

          {/* Desktop Nav */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === ROUTE_PATHS.HOME}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-soft text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <Link
              to={ROUTE_PATHS.FAVOURITES}
              aria-label="Saved favourite properties"
              className="relative inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Heart
                className={cn(
                  'h-4 w-4',
                  favouriteCount > 0 ? 'fill-destructive text-destructive' : 'text-muted-foreground'
                )}
              />
              <span className="hidden sm:inline">Saved</span>
              {favouriteCount > 0 && (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-none text-primary-foreground tabular-nums">
                  {favouriteCount}
                </span>
              )}
            </Link>

            {auth.isAuthenticated ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Button asChild size="sm" variant="subtle">
                  <Link to={dashboardPath}>
                    <LayoutDashboard className="h-4 w-4" />
                    <span className="max-w-28 truncate">{auth.userName?.split(' ')[0]}</span>
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={logout}
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden md:inline">Logout</span>
                </Button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Button asChild size="sm" variant="outline">
                  <Link to={ROUTE_PATHS.AUTH.LOGIN}>Sign In</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to={ROUTE_PATHS.AUTH.REGISTER}>
                    <UserPlus className="h-4 w-4" />
                    Register
                  </Link>
                </Button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border text-foreground hover:bg-muted lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-border bg-surface px-4 py-3 lg:hidden">
            <nav className="flex flex-col gap-1">
              {PUBLIC_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.path === ROUTE_PATHS.HOME}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-md px-3 py-2 text-sm font-medium',
                      isActive ? 'bg-primary-soft text-primary' : 'text-foreground hover:bg-muted'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-2 space-y-2 border-t border-border pt-3">
                {auth.isAuthenticated ? (
                  <>
                    <div className="flex items-center gap-2.5 px-2 py-1">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                        {getInitials(auth.userName ?? 'U')}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {auth.userName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{auth.role}</p>
                      </div>
                    </div>
                    <Button asChild size="sm" className="w-full">
                      <Link to={dashboardPath} onClick={() => setMobileMenuOpen(false)}>
                        Open My Dashboard
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                      }}
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </Button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link to={ROUTE_PATHS.AUTH.LOGIN} onClick={() => setMobileMenuOpen(false)}>
                        Sign In
                      </Link>
                    </Button>
                    <Button asChild size="sm">
                      <Link to={ROUTE_PATHS.AUTH.REGISTER} onClick={() => setMobileMenuOpen(false)}>
                        Register
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-[#0C2136] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <BrandLogo variant="light" showTagline />
              <p className="text-sm leading-relaxed text-slate-400">
                Centralized real estate management platform and multi-source property marketplace
                uniting registered companies, authorized independent agents, and verified property
                owners.
              </p>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Marketplace</h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link to={ROUTE_PATHS.MARKETPLACE} className="hover:text-white">
                    Browse All Properties
                  </Link>
                </li>
                <li>
                  <Link to={`${ROUTE_PATHS.MARKETPLACE}?purpose=sale`} className="hover:text-white">
                    Properties for Sale
                  </Link>
                </li>
                <li>
                  <Link to={`${ROUTE_PATHS.MARKETPLACE}?purpose=rent`} className="hover:text-white">
                    Properties for Rent
                  </Link>
                </li>
                <li>
                  <Link to={`${ROUTE_PATHS.MARKETPLACE}?category=commercial`} className="hover:text-white">
                    Commercial Listings
                  </Link>
                </li>
                <li>
                  <Link to={ROUTE_PATHS.FAVOURITES} className="hover:text-white">
                    Saved Favourites
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Account & Directories</h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link to={ROUTE_PATHS.AGENTS} className="hover:text-white">
                    Independent Agents & Brokers
                  </Link>
                </li>
                <li>
                  <Link to={ROUTE_PATHS.AUTH.LOGIN} className="hover:text-white">
                    Common Platform Sign In
                  </Link>
                </li>
                <li>
                  <Link to={ROUTE_PATHS.AUTH.REGISTER} className="hover:text-white">
                    Register Agent / Customer
                  </Link>
                </li>
                <li>
                  <Link to={ROUTE_PATHS.AUTH.REGISTRATION_STATUS} className="hover:text-white">
                    Check Registration Status
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Contact</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-slate-400">
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                  <span>MG Road, Ernakulam, Kochi, Kerala 682016, India</span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-secondary" />
                  <span>+91 484 400 0199</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-secondary" />
                  <span>contact@keystone-estate.in</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} Keystone Real Estate Management Platform. All rights reserved.</p>
            <p>Single-Company Real Estate Management System (India • INR)</p>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
}
