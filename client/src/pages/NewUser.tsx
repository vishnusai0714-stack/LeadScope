import { useState, useCallback } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api, ApiErrorClass } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { Card } from '../components/ui/card.js';
import { AlertCircle, Mail, Lock, UserPlus, ChevronRight } from 'lucide-react';

export default function NewUser() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isAdmin) return <Navigate to="/users" replace />;

  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 12) {
      setError('Password must be at least 12 characters.');
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setError('Password must include uppercase, lowercase, a number and a symbol.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/users', {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: 'RESEARCHER',
      });
      navigate('/users');
    } catch (err: unknown) {
      if (err instanceof ApiErrorClass) setError(err.message);
      else setError('Failed to create account.');
    } finally {
      setSubmitting(false);
    }
  }, [fullName, email, password, navigate]);

  return (
    <div className="max-w-md mx-auto">
      <Card padding="none" className="p-6">
        <div className="flex items-center gap-2 mb-6">
          <div className="grid h-9 w-9 place-items-center bg-accent text-white">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-[20px] leading-none text-ink">Create researcher account</h2>
        </div>
        <p className="mb-6 text-muted">Administrators can create researcher accounts. Public registration never grants administrator privileges.</p>

        {error ? (
          <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 p-3 text-[13px] text-danger" role="alert">
            <AlertCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <Input label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Temporary password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <p className="text-[12px] text-muted/80">
            Use at least 12 characters with uppercase, lowercase, a number and a symbol. The researcher can change it from their profile.
          </p>
          <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create account'}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <p className="mt-6 text-[13px] text-muted">
          <a href="/users" className="text-accent hover:text-accent-hover underline underline-offset-2">Back to user management</a>
        </p>
      </Card>
    </div>
  );
}
