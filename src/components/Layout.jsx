import { Suspense, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { hasAnyPermission, hasModule, hasPermission, hasRole, useAuth } from "@/features/auth/AuthContext";
import LiveSync from "@/features/auth/LiveSync";
import { setExportAccess } from "@/lib/exportAccess";
import GlobalFetchIndicator from "./GlobalFetchIndicator";
import FilterLoadingBanner from "./FilterLoadingBanner";
import useNewKeyLoading from "@/hooks/useNewKeyLoading";
import { NAV_SECTIONS } from "@/app/routes";
import { subTabLinks } from "@/lib/tabs";
import { withSharedFilters } from "@/features/rpm/filters";
import LoadingSpinner from "./LoadingSpinner";
import RouteErrorBoundary from "./RouteErrorBoundary";
import { Menu, X, UserPlus, ChevronRight, LogOut } from "lucide-react";

/**
 * Filter the nav by what the user may open (cosmetic: the backend enforces):
 *   - section `module` → the module must be allocated, unless the user holds
 *     one of the section's `orPermissions` (Admin: users.view / roles.view …).
 *   - item `permission` → that permission (effective, so module-aware).
 *   - item `anyPermission` → at least one of them (tabbed pages: any tab's).
 *   - item `modules` → at least one allocated (from the item's permissions).
 *   - item `minRole` → role tier.
 *
 * A section with zero visible items is dropped from the sidebar entirely so
 * empty section headers don't render.
 */
function visibleSections(sections, user) {
  if (!user) return [];
  return sections
    .filter((section) => !section.module || hasModule(user, section.module)
      || hasAnyPermission(user, section.orPermissions))
    .map((section) => {
      const items = section.items.filter((item) => {
        if (item.minRole && !hasRole(user.role, item.minRole)) return false;
        if (item.permission && !hasPermission(user, item.permission)) return false;
        if (item.anyPermission && !hasAnyPermission(user, item.anyPermission)) return false;
        // Module gate per item (a section may mix modules): one of the
        // item's modules must be allocated. Admin pages carry none.
        if (item.modules?.length && !item.modules.some((m) => hasModule(user, m))) return false;
        return true;
      });
      return { ...section, items };
    })
    .filter((section) => section.items.length > 0);
}

function SubTabs({ item, user, pathname, search, onPick }) {
  if (!item.tabs) return null;
  const links = subTabLinks(item, (p) => hasPermission(user, p), pathname, search);
  if (!links.length) return null;
  return (
    <div className="ml-6 mt-0.5 mb-1 border-l border-white/10 pl-2 space-y-0.5">
      {links.map((l) => (
        <Link
          key={l.key}
          to={l.to}
          onClick={onPick}
          onMouseEnter={() => l.tab.Component?.preload?.()}
          data-testid={`side-tab-${item.path}-${l.key}`}
          aria-current={l.active ? "page" : undefined}
          className={`block px-3 py-1.5 rounded-lg text-[13px] transition-colors ${
            l.active ? "bg-white/10 text-white font-semibold" : "text-primary-200/60 hover:bg-white/5 hover:text-white"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  // Before the page renders, so its download buttons follow the permission.
  setExportAccess(hasPermission(user, "dash.export"));
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  // Filter / tab change: banner + dimmed figures while new keys load.
  const newLoad = useNewKeyLoading();
  // Presentational only — controls the off-canvas drawer below the lg breakpoint.
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sections = useMemo(() => visibleSections(NAV_SECTIONS, user), [user]);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="flex h-screen bg-primary-50">
      {/* Live-sync: refetches on-screen data when the DB advances (SSE). */}
      <LiveSync />
      {/* Backdrop — mobile only, closes the drawer on tap */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-sm lg:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — off-canvas drawer under lg, static column at lg+ */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] bg-gradient-to-b from-primary-700 to-primary-900 flex flex-col shadow-xl flex-shrink-0 transform transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            {/* The lockup already carries the wordmark, so no text logotype
                beside it. White artwork — only safe on this dark rail.
                logo-wordmark.png is image.png with its transparent padding
                trimmed; the raw file is 60% empty vertically and renders tiny. */}
            <div className="min-w-0">
              <img
                src="/rapidmoney-logo.png"
                alt="RapidMoney"
                className="h-9 w-auto max-w-full object-contain object-left"
              />
              <p className="text-[11px] text-primary-300/70 font-medium mt-2">Analytics Platform</p>
            </div>
            <button
              onClick={closeSidebar}
              className="ml-auto p-1.5 rounded-lg hover:bg-white/10 text-primary-300/60 hover:text-white transition-colors lg:hidden"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 pb-4 space-y-1 overflow-y-auto scrollbar-thin">
          {sections.map((section) => (
            <div key={section.label}>
              <p className="sticky top-0 z-10 bg-primary-800 rounded-md px-3 py-1.5 mb-1 mt-3 text-[10px] font-semibold text-primary-200/80 uppercase tracking-widest">
                {section.label}
              </p>
              {section.items.map((item) => (
                <div key={item.path}>
                <NavLink
                  key={item.path}
                  to={withSharedFilters(item.path, search)}
                  end={item.end}
                  onMouseEnter={() => item.Component.preload?.()}
                  onFocus={() => item.Component.preload?.()}
                  onClick={closeSidebar}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-white/15 text-white shadow-sm"
                        : "text-primary-200/70 hover:bg-white/8 hover:text-white"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className={`w-[18px] h-[18px] flex-shrink-0 ${
                          isActive ? "text-white" : "text-primary-300/60 group-hover:text-primary-200"
                        }`}
                      />
                      <span className="flex-1">{item.label}</span>
                      {item.isNew && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-sm">
                          <span className="relative flex h-1.5 w-1.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                          </span>
                          New
                        </span>
                      )}
                      {isActive &&<ChevronRight className="w-3.5 h-3.5 text-accent-400" />}
                    </>
                  )}
                </NavLink>
                {/* Sub-pages always listed, so the whole dashboard is visible
                    from the side panel (no tab strip on the page). */}
                <SubTabs item={item} user={user} pathname={pathname} search={search} onPick={closeSidebar} />
                </div>
              ))}
              {section.label !== "Affiliate Portal" && <div className="my-3 border-t border-white/8" />}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-white/10">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
                <UserPlus className="w-3.5 h-3.5 text-primary-300/60" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-xs text-primary-200/70 font-medium truncate max-w-[150px]"
                  title={user?.email || user?.username}>
                  {user?.name || user?.username}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-primary-300/50 truncate max-w-[150px]">
                  {user?.roles?.length ? user.roles.map((r) => r.name).join(", ") : user?.role}
                </span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg hover:bg-white/10 text-primary-300/50 hover:text-white transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[10px] text-primary-300/40 font-medium">Analysis Dashboard</p>
          {/* <p className="text-[10px] text-primary-300/30 mt-0.5">QM_PROD_SLAVE_DB</p> */}
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Mobile top bar — hidden once the sidebar becomes static at lg */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 shadow-sm flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-1 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            {/* This bar is white and the lockup is white artwork, so it sits on
                a brand-navy chip rather than disappearing into the background. */}
            <span className="flex items-center rounded-lg bg-primary-800 px-2 py-1 flex-shrink-0">
              <img src="/rapidmoney-logo.png" alt="RapidMoney" className="h-6 w-auto" />
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="ml-auto p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        <main className="flex-1 overflow-auto min-h-0">
          <GlobalFetchIndicator />
          <FilterLoadingBanner active={newLoad.active} slow={newLoad.slow} />
          <div className={`p-4 sm:p-6 lg:p-6 xl:p-8 max-w-[1600px] w-full ${newLoad.active ? "rpm-loading" : ""}`}
               aria-busy={newLoad.active || undefined}>
            <RouteErrorBoundary resetKey={pathname}>
              <Suspense fallback={<LoadingSpinner />}>
                <Outlet />
              </Suspense>
            </RouteErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}
