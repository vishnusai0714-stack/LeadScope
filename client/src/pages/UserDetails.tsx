import { useState, useCallback, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, ApiErrorClass } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { Button } from '../components/ui/button.js';
import { Card } from '../components/ui/card.js';
import { EmptyState } from '../components/ui/empty-state.js';
import {
  User,
  Mail,
  ShieldAlert,
  UserCog,
  Activity,
  Clock,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';

export default function UserDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';
  const isSelf = user?.id === id;

  const [member, setMember] = useState<{
    id: string;
    fullName: string;
    email: string;
    role: 'ADMIN' | 'RESEARCHER';
    isActive: boolean;
    emailVerified: boolean;
    lastLoginAt: string | null;
    createdAt: string;
    updatedAt: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [role, setRole] = useState<'ADMIN' | 'RESEARCHER'>('RESEARCHER');
  const [isActive, setIsActive] = useState(true);

  const loadUser = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const response = await api.get<{ user: typeof member }>(`/users/${id}`);
      setMember(response.data.user);
      setRole(response.data.user!.role);
      setIsActive(response.data.user!.isActive);
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) setError(err.message);
      else setError('Failed to load user.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const canModify = isAdmin || isSelf;
  const canChangeRole = isAdmin;

  const handleSave = useCallback(async () => {
    setError('');
    setSaving(true);
    try {
      const body: Record<string, unknown> = {};
      if (canChangeRole) body.role = role;
      if (isAdmin) body.isActive = isActive;

      const response = await api.patch<{ user: typeof member }>(`/users/${id}`, body);
      setMember(response.data.user);
      setRole(response.data.user!.role);
      setIsActive(response.data.user!.isActive);
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) setError(err.message);
      else setError('Failed to save changes.');
    } finally {
      setSaving(false);
    }
  }, [id, role, isActive, canChangeRole, isAdmin]);

  if (loading || (!member && !error)) return null;

  if (!member) {
    return (
      <div className="flex min-h-[400px] items-center justify-center px-6">
        <EmptyState icon={AlertCircle} title="Unable to load user" description={error} />
      </div>
    );
  }

  const showControls = canModify;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 className="font-display text-[36px] leading-[1.1] tracking-[-0.36px] text-ink">User details</h2>
          <p className="mt-1 text-muted">Account information and administrative controls.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" asChild onClick={() => navigate('/users')}>
            <a>
              <ChevronRight className="-mr-1 h-4 w-4 rotate-180" aria-hidden="true" />
              Back to users
            </a>
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-danger/30 bg-danger/10 p-4 text-[13px] text-danger" role="alert">
          <AlertCircle className="mr-2 h-4 w-4" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card padding="none" className="lg:col-span-2 p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="rounded-lg p-3 bg-surface-strong text-muted">
              <User className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-[17px] leading-none text-ink">{member.fullName}</p>
              <p className="font-mono text-[13px] text-muted">{member.email}</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <InfoRow label="Role" value={member.role} />
            <InfoRow label="Status" value={member.isActive ? 'Active' : 'Inactive'} />
            <InfoRow label="Email verified" value={member.emailVerified ? 'Yes' : 'No'} />
            <InfoRow label="Last login" value={member.lastLoginAt ? new Date(member.lastLoginAt).toLocaleString() : 'Never'} />
            <InfoRow label="Member since" value={new Date(member.createdAt).toLocaleDateString()} />
            <InfoRow label="Account ID" value={member.id} />
          </div>
        </Card>

        {showControls ? (
          <Card padding="none" className="p-6">
            <h3 className="font-display text-[14px] tracking-tight text-ink mb-4">Administrative controls</h3>
            <div className="space-y-4">
              {canChangeRole ? (
                <div>
                  <label className="flex items-center gap-2 mb-2 font-mono text-[12px] text-muted uppercase">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    disabled={!member.isActive && role === 'ADMIN'}
                    className="w-full rounded-full border border-border-strong bg-surface px-3 py-2 text-[13px] text-ink focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    <option value="RESEARCHER">Researcher</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                  {!member.isActive && role === 'ADMIN' && (
                    <p className="mt-1 font-mono text-[11px] text-[#fca5a5]">
                      Cannot assign administrator to an inactive account.
                    </p>
                  )}
                </div>
              ) : null}

              {isAdmin ? (
                <div>
                  <label className="flex items-center gap-2 mb-2 font-mono text-[12px] text-muted uppercase">
                    Status
                  </label>
                  <select
                    value={isActive ? 'true' : 'false'}
                    onChange={(e) => setIsActive(e.target.value === 'true')}
                    disabled={member.id === user?.id}
                    className="w-full rounded-full border border-border-strong bg-surface px-3 py-2 text-[13px] text-ink focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                  {member.id === user?.id && (
                    <p className="mt-1 font-mono text-[11px] text-muted">
                      You cannot change your own status.
                    </p>
                  )}
                </div>
              ) : null}

              <Button
                type="button"
                variant="primary"
                className="w-full"
                disabled={saving || (!canChangeRole && !isAdmin)}
                onClick={handleSave}
              >
                {saving ? 'Saving…' : 'Save changes'}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>

              {!canModify && (
                <p className="text-[12px] text-muted/70">You do not have permission to modify this account.</p>
              )}
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border-strong rounded-lg p-3">
      <p className="font-mono text-[11px] tracking-[0.18em] text-muted/70 uppercase">{label}</p>
      <p className="mt-1 font-mono text-[13px] text-ink break-words">{value}</p>
    </div>
  );
}
