
import { useState, useEffect } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { PATHS } from "../routes/paths";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { isItDepartmentStaff } from "../utils/accessControl";
import { showTopRightToast } from "../utils/sweetalert";
import { SearchInput } from "../components/SearchInput";
import {
  LayoutGrid,
  Users,
  Landmark,
  Monitor,
  Printer,
  ChevronDown,
  LogOut,
  Tag,
  Cpu,
  FolderOpen,
  Sun,
  Moon,
  ScrollText,
  ShieldCheck,
  Trash2,
  Server,
  Activity,
  HardDrive,
  Gauge,
  ShieldAlert,
  Menu,
  X,
} from "lucide-react";

/* ── flat nav items (no group) ── */
const navItems = [

  {
    id: "Overview",
    label: "Overview",
    icon: LayoutGrid,
    path: PATHS.DASHBOARD,
  },
  { id: "Logs", label: "Logs", icon: ScrollText, path: PATHS.LOGS },
  {
    id: "User Management",
    label: "User Management",
    icon: Users,
    path: PATHS.USERS,
  },
  { id: "Computers", label: "Computers", icon: Monitor, path: PATHS.COMPUTERS },
  { id: "Printers", label: "Printers", icon: Printer, path: PATHS.PRINTERS },
  { id: "Warranty", label: "Warranty", icon: ShieldCheck, path: PATHS.WARRANTY },
  { id: "Disposal", label: "Disposal", icon: Trash2, path: PATHS.DISPOSAL },
  { id: "Systems Overview", label: "Systems Overview", icon: Gauge, path: PATHS.SYSTEMS_OVERVIEW, itOnly: true },
  { id: "Systems Inventory", label: "Systems Inventory", icon: Server, path: PATHS.SYSTEMS_INVENTORY, itOnly: true },
  { id: "Infrastructure Monitoring", label: "Infrastructure Monitoring", icon: Activity, path: PATHS.INFRASTRUCTURE_MONITORING, itOnly: true },
  { id: "Backup Monitoring", label: "Backup Monitoring", icon: HardDrive, path: PATHS.BACKUP_MONITORING, itOnly: true },
  { id: "DR / BCP Monitoring", label: "DR / BCP Monitoring", icon: ShieldAlert, path: PATHS.DR_BCP_MONITORING, itOnly: true },
  
];

/* ── "Others" group children ── */
const othersItems = [
  { id: "Brand", label: "Brand", icon: Tag, path: PATHS.BRANDS },
  { id: "Model", label: "Model", icon: Cpu, path: PATHS.MODELS },
  {
    id: "Departments",
    label: "Departments",
    icon: Landmark,
    path: PATHS.DEPARTMENTS,
  },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isItemActive = (itemPath: string) => {
    if (itemPath === PATHS.DASHBOARD) {
      return location.pathname === PATHS.DASHBOARD;
    }
    return location.pathname.startsWith(itemPath);
  };

  const othersHasActive = othersItems.some((i) => isItemActive(i.path));

  const [othersOpen, setOthersOpen] = useState(() => othersHasActive);

  // Auto expand others if navigating into a sub-item
  useEffect(() => {
    if (othersHasActive) {
      setOthersOpen(true);
    }
  }, [othersHasActive]);

  // Close mobile menu on page navigation
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Dynamically set page title
  useEffect(() => {
    const pageTitles: Record<string, string> = {
      [PATHS.DASHBOARD]: 'Overview - Nepal Rastra Bank',
      [PATHS.USERS]: 'User Management - Nepal Rastra Bank',
      [PATHS.COMPUTERS]: 'Computers - Nepal Rastra Bank',
      [PATHS.PRINTERS]: 'Printers - Nepal Rastra Bank',
      [PATHS.WARRANTY]: 'Warranty Tracking - Nepal Rastra Bank',
      [PATHS.DISPOSAL]: 'Hardware Disposal - Nepal Rastra Bank',
      [PATHS.SYSTEMS_OVERVIEW]: 'Systems Overview - Nepal Rastra Bank',
      [PATHS.SYSTEMS_INVENTORY]: 'Systems Inventory - Nepal Rastra Bank',
      [PATHS.INFRASTRUCTURE_MONITORING]: 'Infrastructure Monitoring - Nepal Rastra Bank',
      [PATHS.BACKUP_MONITORING]: 'Backup Monitoring - Nepal Rastra Bank',
      [PATHS.DR_BCP_MONITORING]: 'DR / BCP Monitoring - Nepal Rastra Bank',
      [PATHS.LOGS]: 'Computer Logs - Nepal Rastra Bank',
      [PATHS.BRANDS]: 'Hardware Brands - Nepal Rastra Bank',
      [PATHS.MODELS]: 'Hardware Models - Nepal Rastra Bank',
      [PATHS.DEPARTMENTS]: 'Departments - Nepal Rastra Bank',
    };

    let title = 'Nepal Rastra Bank - Hardware Inventory System';
    for (const [path, pageTitle] of Object.entries(pageTitles)) {
      if (isItemActive(path)) {
        title = pageTitle;
        break;
      }
    }
    document.title = title;
  }, [location.pathname]);

  const rawName = user
    ? [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username
    : "";

  const displayName = rawName
    ? rawName
        .split(/[\s._]+/)
        .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ")
    : "User";

  const initials = displayName && displayName !== "User"
    ? displayName.charAt(0).toUpperCase()
    : "U";

  const roleName = user?.role
    ? user.role.toUpperCase()
    : user?.is_superuser
    ? "SUPER ADMIN"
    : "IT SUPPORT";


  const canAccessSystems = isItDepartmentStaff(user);

  /* search: show flat items + "Others" header when any child matches */
  const visibleNavItems = navItems.filter((item) => !item.itOnly || canAccessSystems);
  const filteredNav = visibleNavItems.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const filteredOthers = othersItems.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const showOthersGroup = filteredOthers.length > 0;

  const renderNavContent = () => (
    <>
      <div className="flex flex-col min-h-0 flex-1 overflow-y-auto">
        {/* brand */}
        <div className="mb-5 px-2 pt-2 flex items-center justify-between">
          <h1 className="text-lg font-bold tracking-tight text-[#7C3AED] dark:text-white">
            Nepal Rastra Bank
          </h1>
          {mobileMenuOpen && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* search */}
        <div className="mb-5 px-1">
          <SearchInput
            className="w-full"
            value={searchQuery}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* nav links */}
        <nav className="space-y-1">
          {/* ── flat items ── */}
          {filteredNav.map((item) => {
            const isActive = isItemActive(item.path);
            const IconComponent = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.path)}
                className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-all duration-200 ease-out active:scale-[0.98] ${
                  isActive
                    ? "bg-[#F5F0FF] dark:bg-[#27272a] text-[#7C3AED] dark:text-white font-semibold shadow-2xs"
                    : "text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800/60 hover:text-gray-900 dark:hover:text-white hover:translate-x-0.5"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconComponent
                    className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                      isActive
                        ? "text-[#7C3AED] dark:text-white"
                        : "text-gray-500 dark:text-zinc-400 group-hover:text-gray-900 dark:group-hover:text-white"
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {isActive && (
                  <div className="absolute right-0 top-1 bottom-1 w-1 rounded-r-md bg-[#7C3AED] dark:bg-white shadow-xs" />
                )}
              </button>
            );
          })}

          {/* ── Others collapsible group ── */}
          {showOthersGroup && (
            <div>
              {/* group header */}
              <button
                type="button"
                onClick={() => setOthersOpen((o) => !o)}
                className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-all duration-200 ease-out active:scale-[0.98] ${
                  othersHasActive && !othersOpen
                    ? "bg-[#F5F0FF] dark:bg-[#27272a] text-[#7C3AED] dark:text-white font-semibold shadow-2xs"
                    : "text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800/60 hover:text-gray-900 dark:hover:text-white hover:translate-x-0.5"
                }`}
              >
                <div className="flex items-center gap-3">
                  <FolderOpen
                    className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                      othersHasActive
                        ? "text-[#7C3AED] dark:text-white"
                        : "text-gray-500 dark:text-zinc-400"
                    }`}
                  />
                  <span>Others</span>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-300 ${
                    othersOpen ? "rotate-180" : ""
                  } ${
                    othersHasActive
                      ? "text-[#7C3AED] dark:text-white"
                      : "text-gray-400 dark:text-zinc-500"
                  }`}
                />
                {othersHasActive && !othersOpen && (
                  <div className="absolute right-0 top-1 bottom-1 w-1 rounded-r-md bg-[#7C3AED] dark:bg-white shadow-xs" />
                )}
              </button>

              {/* group children */}
              {(othersOpen || othersHasActive) && (
                <div className="ml-3 mt-1 space-y-0.5 border-l-2 border-purple-100 dark:border-zinc-800 pl-3 transition-all duration-300 animate-fade-in">
                  {filteredOthers.map((item) => {
                    const isActive = isItemActive(item.path);
                    const IconComponent = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.path)}
                        className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all duration-200 ease-out active:scale-[0.98] ${
                          isActive
                            ? "bg-[#F5F0FF] dark:bg-[#27272a] text-[#7C3AED] dark:text-white font-semibold shadow-2xs"
                            : "text-gray-600 dark:text-zinc-400 hover:bg-gray-50 dark:hover:bg-zinc-800/60 hover:text-gray-900 dark:hover:text-white hover:translate-x-0.5"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <IconComponent
                            className={`h-4 w-4 transition-transform duration-200 group-hover:scale-110 ${
                              isActive
                                ? "text-[#7C3AED] dark:text-white"
                                : "text-gray-500 dark:text-zinc-400"
                            }`}
                          />
                          <span>{item.label}</span>
                        </div>
                        {isActive && (
                          <div className="absolute right-0 top-1 bottom-1 w-1 rounded-r-md bg-[#7C3AED] dark:bg-white shadow-xs" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </nav>
      </div>

      {/* user footer */}
      <div className="flex items-center justify-between border-t border-gray-100 dark:border-[#27272a] pt-4 px-1">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7C3AED] dark:bg-zinc-800 dark:border dark:border-zinc-700 text-xs font-bold text-white uppercase shadow-xs transition-transform hover:scale-105">
            {initials}
          </div>
          <div className="flex flex-col text-left">
            <span className="text-xs font-bold text-gray-900 dark:text-white leading-tight">
              {displayName}
            </span>
            <span className="text-[10px] font-semibold tracking-wider text-gray-400 dark:text-zinc-500 uppercase">
              {roleName}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 text-gray-400 hover:text-gray-700 dark:text-zinc-400 dark:hover:text-white transition-all cursor-pointer rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 active:scale-90"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400 transition-transform duration-300 hover:rotate-45" />
            ) : (
              <Moon className="h-4 w-4 text-gray-600 transition-transform duration-300 hover:-rotate-12" />
            )}
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              showTopRightToast("Logged out successfully", "info");
              navigate(PATHS.LOGIN, { replace: true });
            }}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:text-zinc-400 dark:hover:text-white transition-all cursor-pointer rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 active:scale-90"
            aria-label="Logout"
          >
            <LogOut className="h-4 w-4 transition-transform duration-200 hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-[#F8F9FD] dark:bg-[#09090b] font-sans antialiased text-gray-900 dark:text-[#f4f4f5] transition-colors duration-200 flex-row">
      {/* Mobile Top Header (hidden for desktop consistency) */}
      <header className="hidden items-center justify-between border-b border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#121215] px-4 py-3 sticky top-0 z-30 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800"
            aria-label="Open sidebar menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          <span className="text-base font-bold text-[#7C3AED] dark:text-white">
            Nepal Rastra Bank
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 text-gray-400 hover:text-gray-700 dark:text-zinc-400 dark:hover:text-white rounded-lg"
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-gray-600" />
            )}
          </button>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7C3AED] text-xs font-bold text-white uppercase">
            {initials}
          </div>
        </div>
      </header>

      {/* Mobile Backdrop & Drawer */}
      {false && mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-72 flex-col justify-between bg-white dark:bg-[#121215] p-4 shadow-2xl z-50 animate-slide-in-right">
            {renderNavContent()}
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="flex w-64 flex-col justify-between border-r border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#121215] p-4 shrink-0 sticky top-0 h-screen overflow-hidden transition-colors duration-200">
        {renderNavContent()}
      </aside>

      {/* page content rendered here with smooth fade-in route transition */}
      <main className="flex-1 min-w-0 p-4 md:p-6 overflow-y-auto overflow-x-hidden min-h-screen bg-[#F8F9FD] dark:bg-[#09090b] transition-colors duration-200">
        <div key={location.pathname} className="animate-fade-in-up">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

