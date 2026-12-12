import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiErrorClass } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { Card } from '../components/ui/card.js';
import { AlertCircle, Mail, User, Lock, ShieldAlert, ChevronRight } from 'lucide-react';

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<{
    id: string;
    fullName: string;
    email: string;
    role: string;
    isActive: boolean;
    emailVerified: boolean;
    lastLoginAt: string | null;
    createdAt: string;
    updatedAt: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get<{ user: typeof profile }>('/profile');
      setProfile(response.data.user);
      setFullName(response.data.user!.fullName);
      setEmail(response.data.user!.email);
    } catch {
      navigate('/login');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');

    if (!email.includes('@')) {
      setFormError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.patch<{ user: typeof profile }>('/profile', {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password: password || undefined,
      });
      setProfile(response.data.user);
      setFullName(response.data.user!.fullName);
      setEmail(response.data.user!.email);
      setPassword('');
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) {
        setFormError(err.message || 'Update failed.');
      } else {
        setFormError('Update failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }, [fullName, email, password]);

  if (loading || !profile) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-[36px] leading-[1.1] tracking-[-0.36px] text-ink">User profile</h2>
        <p className="mt-1 text-muted">Manage your account details.</p>
      </div>

      <div className="max-w-2xl">
        <Card padding="none" className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-start gap-6">
            <div className="flex-1 space-y-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg p-2 bg-surface-strong text-muted">
                  <User className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-display text-[15px] leading-none text-ink">{profile.fullName}</p>
                  <p className="font-mono text-[12px] text-muted">{profile.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 pt-4 border-t border-border-strong">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-mono ${
                    profile.isActive
                      ? 'border-accent/30 bg-accent/10 text-accent'
                      : 'border-[#fca5a5]/30 bg-[#fca5a5]/10 text-[#fca5a5]'
                  }`}
                >
                  {profile.isActive ? 'Active' : 'Inactive'}
                </span>
                <span className="font-mono text-[12px] text-muted">{profile.role}</span>
                <span className="font-mono text-[12px] text-muted">
                  {profile.emailVerified ? 'Email verified' : 'Email not verified'}
                </span>
              </div>
              <div className="space-y-2 pt-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] text-muted">Last login</span>
                  <span className="font-mono text-[12px] text-muted">
                    {profile.lastLoginAt ? new Date(profile.lastLoginAt).toLocaleString() : 'Never'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] text-muted">Member since</span>
                  <span className="font-mono text-[12px] text-muted">
                    {new Date(profile.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <p className="mt-4 font-mono text-[12px] text-muted">
                Use the form below to update your name, email, or password.
              </p>
            </div>

            <Card padding="none" className="w-full lg:w-80 p-6 border border-border-strong bg-surface-strong">
              <h3 className="font-display text-[14px] tracking-tight text-ink mb-4">Account actions</h3>
              {user?.role === 'ADMIN' ? (
                <Button variant="ghost" className="w-full text-left" onClick={() => navigate('/users')}>
                  <ShieldAlert className="mr-2 h-4 w-4" aria-hidden="true" />
                  User management
                </Button>
              ) : null}
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
                className="mt-3 w-full text-left text-[12px] font-semibold uppercase tracking-[0.65px] text-danger hover:text-white"
              >
                <Mail className="mr-2 h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </Card>
          </div>
        </Card>

        <Card padding="none" className="mt-6 p-6">
          <h3 className="font-display text-[15px] tracking-tight text-ink mb-4">Update profile</h3>
          {formError ? (
            <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-3 text-[13px] text-danger" role="alert">
              <AlertCircle className="mr-2 h-4 w-4" aria-hidden="true" />
              {formError}
            </div>
          ) : null}
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label="New password (leave blank to keep current)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save changes'}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
