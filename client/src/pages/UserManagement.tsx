import { useState, useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiErrorClass } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { Card } from '../components/ui/card.js';
import { EmptyState } from '../components/ui/empty-state.js';
import {
  Users,
  Search,
  Filter,
  ShieldAlert,
  UserPlus,
  Eye,
  Edit,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: 'ADMIN' | 'RESEARCHER';
  isActive: boolean;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface UsersResponse {
  items: UserRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export default function UserManagement() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  const roleBadge = (role: 'ADMIN' | 'RESEARCHER') =>
    role === 'ADMIN'
      ? 'inline-flex items-center gap-1.5 rounded-full border border-[#fca5a5]/30 bg-[#fca5a5]/10 text-[#fca5a5] px-2 py-0.5 text-[11px] font-mono'
      : 'inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 text-accent px-2 py-0.5 text-[11px] font-mono';

  const statusBadge = (isActive: boolean) =>
    isActive
      ? 'inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 text-accent px-2 py-0.5 text-[11px] font-mono'
      : 'inline-flex items-center gap-1.5 rounded-full border border-[#fca5a5]/30 bg-[#fca5a5]/10 text-[#fca5a5] px-2 py-0.5 text-[11px] font-mono';

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      const page = searchParams.get('page') || '1';
      const limit = searchParams.get('limit') || '10';
      const search = searchParams.get('search') || '';
      const role = searchParams.get('role') || '';
      const isActive = searchParams.get('isActive') || '';
      params.set('page', page);
      params.set('limit', limit);
      if (search) params.set('search', search);
      if (role) params.set('role', role);
      if (isActive) params.set('isActive', isActive);

      const response = await api.get<UsersResponse>(`/users?${params.toString()}`);
      const usersData: any = response.data ?? {};
      const items = usersData.items ?? usersData.users ?? [];
      setUsers(Array.isArray(items) ? items : []);
      setPagination(usersData.pagination ?? { page: 1, limit: 10, total: items.length ?? 0, totalPages: 1 });
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) setError(err.message);
      else setError('Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const setQuery = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value) next.set(key, value); else next.delete(key);
      next.set('page', '1');
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const handleStatusChange = useCallback(async (id: string, isActive: boolean) => {
    try {
      await api.patch(`/users/${id}/status`, { isActive });
      await loadUsers();
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) setError(err.message);
      else setError('Failed to update status.');
    }
  }, [loadUsers]);

  if (loading) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-[36px] leading-[1.1] tracking-[-0.36px] text-ink">User management</h2>
          <p className="mt-1 text-muted">Administrate platform accounts and access.</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          {isAdmin ? (
            <Button
              asChild
              variant="primary"
              className="flex items-center gap-2"
              onClick={() => navigate('/users/new')}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Create researcher
            </Button>
          ) : null}
        </div>
      </div>

      <Card padding="none" className="p-5">
        <div className="flex flex-col md:flex-row md:items-center gap-4 mb-5">
          <div className="flex-1 min-w-[220px]">
            <Input
              label="Search by name or email"
              value={searchParams.get('search') ?? ''}
              onChange={(e) => setQuery('search', e.target.value)}
            />
          </div>
          <div className="min-w-[150px]">
            <select
              value={searchParams.get('role') ?? ''}
              onChange={(e) => setQuery('role', e.target.value)}
              className="block w-full rounded-full border border-border-strong bg-surface px-3 py-2 text-[13px] text-ink focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="">All roles</option>
              <option value="ADMIN">Administrator</option>
              <option value="RESEARCHER">Researcher</option>
            </select>
          </div>
          <div className="min-w-[180px]">
            <select
              value={searchParams.get('isActive') ?? ''}
              onChange={(e) => setQuery('isActive', e.target.value)}
              className="block w-full rounded-full border border-border-strong bg-surface px-3 py-2 text-[13px] text-ink focus:outline-none focus:ring-1 focus:ring-accent"
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setQuery('page', String(pagination.page - 1))}
              disabled={pagination.page === 1}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setQuery('page', String(pagination.page + 1))}
              disabled={pagination.page >= pagination.totalPages}
            >
              Next
            </Button>
          </div>
        </div>

        {users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            description={error || 'Try adjusting your search or filters.'}
            action={
              error ? null : (
                <Button variant="ghost" size="sm" onClick={() => loadUsers()}>
                  Refresh
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border-strong text-muted/70">
                  <th className="pb-3 font-medium">Name</th>
                  <th className="pb-3 font-medium">Email</th>
                  <th className="pb-3 font-medium">Role</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Last login</th>
                  <th className="pb-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((member) => (
                  <tr
                    key={member.id}
                    className="border-b border-border/50 hover:bg-surface-strong transition-colors"
                  >
                    <td className="py-3">
                      <span className="font-mono text-[12px] text-ink">{member.fullName}</span>
                    </td>
                    <td className="py-3">
                      <span className="font-mono text-[12px] text-muted truncate max-w-xs">
                        {member.email}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={roleBadge(member.role)}>{member.role}</span>
                    </td>
                    <td className="py-3">
                      <span className={statusBadge(member.isActive)}>
                        {member.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className="font-mono text-[12px] text-muted">
                        {member.lastLoginAt
                          ? new Date(member.lastLoginAt).toLocaleDateString()
                          : 'Never'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          title="View details"
                          onClick={() => navigate(`/users/${member.id}`)}
                        >
                          <a>
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </a>
                        </Button>
                        {isAdmin && member.id !== user?.id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleStatusChange(member.id, !member.isActive)}
                            title={member.isActive ? 'Deactivate' : 'Activate'}
                          >
                            {member.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          <p className="font-mono text-[12px] text-muted">
            Showing {pagination.total} user{pagination.total !== 1 ? 's' : ''}
          </p>
          <p className="font-mono text-[12px] text-muted">
            Page {pagination.page} of {pagination.totalPages}
          </p>
        </div>
      </Card>
    </div>
  );
}
