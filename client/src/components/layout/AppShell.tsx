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
            'fixed inset-0 z-30 bg-stone-950/40 backdrop-blur-sm',
            sidebarOpen ? 'block' : 'hidden',
            'md:hidden',
          )}
          onClick={handleToggle}
          aria-hidden="true"
        />

        <header className="sticky top-0 z-20 h-16 shrink-0 border-b border-border-strong bg-surface/95 backdrop-blur px-5 flex items-center justify-between md:px-8">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggle}
              className="md:hidden rounded-full p-1.5 text-muted hover:bg-surface-strong hover:text-ink"
              aria-label="Open navigation"
            >
              <svg className="h-5 w-5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          <div className="flex items-center gap-3 text-[12px] font-mono text-muted uppercase tracking-wider">
            <span className="text-ink">{user?.email ?? 'Guest'}</span>
            <span className="border border-border-strong rounded-full px-1.5 py-0.5 text-[10px]">
              {user?.role}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-background p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}

// Re-export Outlet so lazy routes render inside the shell implicitly via App routes.
export { Outlet };
