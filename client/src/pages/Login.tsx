import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { api, setAccessToken } from '../lib/api.js';
import { publicRegistrationEnabled } from '../lib/runtime-config.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { Card } from '../components/ui/card.js';
import { AlertCircle, Lock, Mail, ChevronRight } from 'lucide-react';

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
    <div className="flex min-h-screen flex-col items-center justify-center px-6">
      <Card padding="lg" className="w-full max-w-md">
        <div className="flex items-center gap-2 mb-8">
          <div className="rounded-lg p-2 bg-accent text-stone-900">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-display font-semibold text-[18px] leading-none text-ink">LeadScope</span>
        </div>

        <h2 className="mb-2 font-display text-[20px] leading-none text-ink">Sign in</h2>
        <p className="mb-6 text-muted">Access your LeadScope account.</p>

        {error ? (
          <div className="mb-5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-[13px] text-danger" role="alert">
            <AlertCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Email address" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />

          <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        {publicRegistrationEnabled ? (
          <p className="mt-6 text-[13px] text-muted">
            Don&apos;t have an account?{' '}
            <a href="/register" className="text-accent hover:text-accent-hover underline underline-offset-2">Register</a>
          </p>
        ) : null}
      </Card>
    </div>
  );
}
