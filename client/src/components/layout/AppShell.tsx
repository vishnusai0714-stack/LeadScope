import { useState, useCallback, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar.js';
import { useAuth } from '../../hooks/useAuth.js';
import { cn } from '../../lib/utils.js';

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  const handleToggle = useCallback(() => setSidebarOpen((open) => !open), []);

  return (
    <div className="flex h-screen">
      <Sidebar mobileOpen={sidebarOpen} onMobileClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Mobile backdrop */}
        <div
          className={cn(
            'fixed inset-0 z-30 bg-black/70',
            sidebarOpen ? 'block' : 'hidden',
            'md:hidden',
          )}
          onClick={handleToggle}
          aria-hidden="true"
        />

        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-border-strong bg-background px-5 md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleToggle}
              className="p-1.5 text-muted transition-colors hover:bg-white/10 hover:text-ink md:hidden"
              aria-label="Open navigation"
            >
              <svg className="h-5 w-5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <a href="/dashboard" className="flex items-center gap-2 md:hidden">
              <span className="grid h-6 w-6 place-items-center bg-accent text-[9px] font-bold tracking-[0.06em] text-white">
                LS
              </span>
              <span className="font-display text-[12px] font-semibold uppercase tracking-[0.14em] text-ink">
                LeadScope
              </span>
            </a>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono uppercase tracking-[1.1px] text-muted">
            <span className="hidden text-ink sm:inline">{user?.email ?? 'Guest'}</span>
            <span className="border border-accent/60 px-2 py-1 text-[10px] font-semibold text-accent">
              {user?.role}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-background p-5 md:p-8 lg:p-10">{children}</main>
      </div>
    </div>
  );
}

// Re-export Outlet so lazy routes render inside the shell implicitly via App routes.
export { Outlet };
