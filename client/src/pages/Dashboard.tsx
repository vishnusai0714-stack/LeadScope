import { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { Card } from '../components/ui/card.js';
import { Button } from '../components/ui/button.js';
import { EmptyState } from '../components/ui/empty-state.js';
import {
  Users,
  User,
  Activity,
  BarChart3,
  Globe,
  FileText,
  CalendarClock,
  Columns3,
  ShieldAlert,
  UsersRound,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { leadStatusClass } from '../lib/utils.ts';

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  researcherCount: number;
  adminCount: number;
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    createdAt: string;
    user: { id: string; email: string; role: string } | null;
  }>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);

  const loadStats = useCallback(async () => {
    if (user?.role !== 'ADMIN') {
      setStatsLoading(false);
      return;
    }
    try {
      const response = await api.get<AdminStats>('/admin/stats');
      setStats(response.data);
    } catch {
      setStatsError(true);
    } finally {
      setStatsLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-8">
      <div className="border-b border-border-strong pb-6">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[1.1px] text-accent">
          Workspace overview
        </p>
        <h2 className="mt-3 font-display text-[36px] leading-[1.1] tracking-[-0.36px] text-ink">
          Welcome back, {user?.email?.split('@')[0] ?? 'there'}
        </h2>
        <p className="mt-2 text-[14px] text-muted">Here&apos;s an overview of your LeadScope workspace.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        <StatCard
          label="Total registered users"
          value={statsLoading ? '—' : stats?.totalUsers ?? 0}
          icon={Users}
          accent="bg-accent/10 text-accent"
        />
        <StatCard
          label="Active users"
          value={statsLoading ? '—' : stats?.activeUsers ?? 0}
          icon={Activity}
          accent="bg-accent/10 text-accent"
        />
        <StatCard
          label="Researchers"
          value={statsLoading ? '—' : stats?.researcherCount ?? 0}
          icon={UsersRound}
          accent={leadStatusClass('RESEARCHING')}
        />
        <StatCard
          label="Administrators"
          value={statsLoading ? '—' : stats?.adminCount ?? 0}
          icon={ShieldCheck}
          accent="bg-status-not-relevant/10 text-status-not-relevant"
        />
      </div>

      <section className="grid gap-6">
        <div className="lg:col-span-2">
          <Card padding="none">
            <div className="p-6 border-b border-border-strong">
              <h3 className="font-display text-[15px] tracking-tight text-ink">
                Recent administrative activity
              </h3>
              <p className="mt-1 text-[13px] text-muted">
                Audit-log events from user and account administration.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border-strong text-muted/70">
                    <th className="pb-3 font-medium">Action</th>
                    <th className="pb-3 font-medium">Entity</th>
                    <th className="pb-3 font-medium">Performed by</th>
                    <th className="pb-3 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {(statsLoading || statsError || !stats ? [] : stats.recentActivity).map(
                    (event) => (
                      <tr
                        key={event.id}
                        className="border-b border-border/50 hover:bg-surface-strong transition-colors"
                      >
                        <td className="py-3 font-mono text-[12px] text-muted">
                          {event.action}
                        </td>
                        <td className="py-3 font-mono text-[12px] text-muted">
                          {event.entity}
                        </td>
                        <td className="py-3">
                          <span className="font-mono text-[12px] text-muted">
                            {event.user?.email ?? 'System'}
                          </span>
                          <br />
                          <span className="font-mono text-[11px] text-muted/70">
                            {event.user?.role}
                          </span>
                        </td>
                        <td className="py-3 font-mono text-[12px] text-muted">
                          {new Date(event.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ),
                  )}
                  {(statsLoading || statsError || !stats || stats.recentActivity.length === 0) && (
                    <tr>
                      <td className="py-8 text-center text-muted" colSpan={4}>
                        {user?.role !== 'ADMIN'
                          ? 'Activity feed is available to administrators.'
                          : statsLoading
                            ? 'Loading…'
                            : 'No recent administrative activity.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <aside className="lg:col-span-1">
          <Card padding="sm">
            <h3 className="font-display text-[15px] leading-none text-ink mb-4">
              Your account
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">Role</span>
                <span className="font-medium text-ink">{user?.role}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">Email</span>
                <span className="font-medium text-ink truncate max-w-[220px]">
                  {user?.email}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">Status</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                  Active
                </span>
              </div>
            </div>
            <div className="mt-5">
              <Button variant="secondary" asChild className="w-full">
                <a href="/profile">View profile</a>
              </Button>
            </div>
          </Card>
        </aside>
      </section>

      <section>
        <h3 className="font-display text-[15px] tracking-tight text-ink mb-4">
          Workspace shortcuts
        </h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <PhaseCard
            href="/pipeline"
            icon={Columns3}
            title="Pipeline"
            description="Move leads through the business development stages."
          />
          <PhaseCard
            href="/leads"
            icon={Globe}
            title="Leads"
            description="Discover, categorize and prioritize business prospects."
          />
          <PhaseCard
            href="/follow-ups"
            icon={CalendarClock}
            title="Follow-ups"
            description="See due, overdue and upcoming actions."
          />
          <PhaseCard
            href="/leads"
            icon={FileText}
            title="Research Workspace"
            description="Research notes, sources and service opportunities."
          />
        </div>
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  accent: string;
}) {
  return (
    <Card padding="none" className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">
            {label}
          </p>
          <p className="mt-1 font-display text-[36px] font-medium leading-none tracking-[-0.4px] text-ink">{value}</p>
        </div>
        <div className="grid h-11 w-11 place-items-center bg-accent/15 text-accent">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </Card>
  );
}

function PhaseCard({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <Link
      to={href}
      className="group block border border-border-strong bg-surface p-5 transition-colors hover:border-accent"
    >
      <div className="mb-4 flex h-10 w-10 items-center justify-center bg-background text-muted transition-colors group-hover:text-accent">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h4 className="mb-2 font-display text-[16px] font-medium uppercase leading-none tracking-[0.08em] text-ink">{title}</h4>
      <p className="text-[13px] text-muted">{description}</p>
    </Link>
  );
}
