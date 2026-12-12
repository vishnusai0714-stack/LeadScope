import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { api, setAccessToken } from '../lib/api.js';
import { publicRegistrationEnabled } from '../lib/runtime-config.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { AuthLayout } from '../components/layout/AuthLayout.js';
import { AlertCircle, ChevronRight } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post<{ user: { id: string; email: string; role: string }; accessToken: string }>(
        '/auth/login',
        { email, password },
      );

      const { user, accessToken } = response.data;
      setAccessToken(accessToken);
      login(accessToken, { id: user.id, email: user.email, role: user.role as any });
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      if (err instanceof Error && (err as any).status === 429) {
        setError('Too many login attempts. Please try again later.');
      } else if (err instanceof Error) {
        setError((err as any).message || 'Invalid email or password.');
      } else {
        setError('Invalid email or password.');
      }
    } finally {
      setSubmitting(false);
    }
  }, [email, password, login, navigate]);

  return (
    <AuthLayout
      eyebrow="01 / Access"
      title="Sign in"
      description="Access your LeadScope workspace."
    >
      {error ? (
        <div className="mb-6 flex items-start gap-2 border-l-2 border-danger bg-danger/10 p-3 text-[13px] text-danger" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        <Input label="Email address" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />

        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      {publicRegistrationEnabled ? (
        <p className="mt-7 border-t border-border-strong pt-5 text-[13px] text-muted">
          Don&apos;t have an account?{' '}
          <a href="/register" className="font-semibold uppercase tracking-[1.1px] text-accent hover:text-white">
            Register
          </a>
        </p>
      ) : null}
    </AuthLayout>
  );
}
