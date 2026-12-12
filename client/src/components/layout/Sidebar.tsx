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
        'fixed inset-y-0 left-0 z-40 w-64 transform border-r border-border-strong bg-background transition-transform duration-300 md:relative md:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
      )}
      aria-label="Main navigation"
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border-strong px-5">
        <a href="/dashboard" className="flex items-center gap-3" onClick={() => onMobileClose?.()}>
          <span className="grid h-7 w-7 place-items-center bg-accent text-[11px] font-bold tracking-[0.08em] text-white">
            LS
          </span>
          <span className="font-display text-[15px] font-semibold uppercase tracking-[0.16em] text-ink">
            LeadScope
          </span>
        </a>
        <button
          type="button"
          onClick={onMobileClose}
          className="p-1.5 text-muted transition-colors hover:bg-white/10 hover:text-ink md:hidden"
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
                  'flex items-center gap-3 px-3 py-3 text-[12px] font-semibold uppercase leading-none tracking-[0.65px] transition-colors',
                  disabled
                    ? 'cursor-not-allowed text-muted-strong'
                    : active
                      ? 'bg-accent text-white'
                      : 'text-muted hover:bg-white/5 hover:text-ink',
                )}
                aria-current={active ? 'page' : undefined}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.comingSoon && (
                  <span className="ml-auto rounded-full border border-border-strong bg-surface-strong px-2 py-0.5 text-[10px] font-mono text-muted">
                    Coming in a later phase
                  </span>
                )}
                {item.adminOnly && !isAdmin && (
                  <span className="ml-auto rounded-full border border-border/50 bg-surface/50 px-2 py-0.5 text-[10px] font-mono text-muted/60">
                    Admin only
                  </span>
                )}
              </a>
            );
          })}
        </div>

        <div className="px-4 pt-6">
          <div className="border-t border-border-strong pt-4">
            <p className="mb-3 font-mono text-[10px] font-semibold tracking-[1.1px] text-muted/70 uppercase">
              Account
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 px-3 py-3 text-left text-[12px] font-semibold uppercase leading-none tracking-[0.65px] text-muted transition-colors hover:bg-white/5 hover:text-ink"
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