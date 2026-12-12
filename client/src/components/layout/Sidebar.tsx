import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ShieldAlert,
  UserCog,
  Settings,
  FileText,
  BarChart3,
  Globe,
  CalendarClock,
  Columns3,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils.js';
import { useAuth } from '../../hooks/useAuth.js';

type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: React.ElementType;
  adminOnly?: boolean;
  comingSoon?: boolean;
  activePrefix?: string;
};

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { key: 'pipeline', label: 'Pipeline', href: '/pipeline', icon: Columns3 },
  { key: 'leads', label: 'Leads', href: '/leads', icon: Globe },
  {
    key: 'research',
    label: 'Research Workspace',
    href: '/leads',
    icon: FileText,
    activePrefix: '/leads/',
  },
  {
    key: 'followups',
    label: 'Follow-ups',
    href: '/follow-ups',
    icon: CalendarClock,
  },
  {
    key: 'analytics',
    label: 'Analytics',
    href: '/analytics',
    icon: BarChart3,
  },
  {
    key: 'users',
    label: 'User Management',
    href: '/users',
    icon: Users,
    adminOnly: true,
  },
  { key: 'settings', label: 'Settings', href: '/profile', icon: Settings },
];

export function Sidebar({
  mobileOpen = false,
  onMobileClose,
}: {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const isAdmin = user?.role === 'ADMIN';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 w-64 transform border-r border-border-strong bg-surface transition-transform duration-300 md:relative md:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
      )}
      aria-label="Main navigation"
    >
      <div className="flex items-center justify-between h-16 px-5 shrink-0 border-b border-border-strong">
        <span className="font-display font-bold text-[15px] tracking-tight text-ink">LeadScope</span>
        <button
          type="button"
          onClick={onMobileClose}
          className="md:hidden rounded-full p-1.5 text-muted hover:bg-surface-strong hover:text-ink"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 py-4 overflow-y-auto">
        <div className="px-4 space-y-1">
          {NAV_ITEMS.filter((item) => !(item.adminOnly && !isAdmin)).map((item) => {
            const active = item.activePrefix
              ? pathname.startsWith(item.activePrefix)
              : pathname === item.href;
            const disabled = item.comingSoon;
            return (
              <a
                key={item.key}
                href={item.href}
                onClick={(e) => {
                  if (disabled) {
                    e.preventDefault();
                    return;
                  }
                  onMobileClose?.();
                }}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm leading-6 transition-colors',
                  disabled
                    ? 'text-muted-strong cursor-not-allowed'
                    : active
                      ? 'bg-accent text-stone-900'
                      : 'text-muted hover:text-ink hover:bg-surface-strong',
                )}
                aria-current={active ? 'page' : undefined}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className={cn(disabled ? 'font-medium' : 'font-normal')}>
                  {item.label}
                </span>
                {item.comingSoon && (
                  <span className="ml-auto px-2 py-0.5 rounded-full border border-border-strong bg-surface-strong text-[10px] font-mono text-muted">
                    Coming in a later phase
                  </span>
                )}
                {item.adminOnly && !isAdmin && (
                  <span className="ml-auto px-2 py-0.5 rounded-full border border-border/50 bg-surface/50 text-[10px] font-mono text-muted/60">
                    Admin only
                  </span>
                )}
              </a>
            );
          })}
        </div>

        <div className="px-4 pt-6">
          <div className="border-t border-border-strong pt-4">
            <p className="mb-3 font-mono text-[11px] tracking-[0.18em] text-muted/70 uppercase">Account</p>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-3 w-full rounded-lg px-3 py-2.5 text-left text-sm leading-6 text-muted hover:text-ink hover:bg-surface-strong transition-colors"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </nav>
    </aside>
  );
}