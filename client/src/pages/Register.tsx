import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { AuthLayout } from '../components/layout/AuthLayout.js';
import { AlertCircle, ChevronRight } from 'lucide-react';

function validatePassword(password: string): string | null {
  if (password.length < 12) return 'Password must be at least 12 characters.';
  if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must contain a number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain a special character.';
  return null;
}

export default function Register() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/register', {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });

      navigate('/login');
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError((err as any).message || 'Registration failed. Please try again.');
      } else {
        setError('Registration failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }, [fullName, email, password, confirmPassword, navigate]);

  return (
    <AuthLayout
      eyebrow="02 / Registration"
      title="Create account"
      description="Join LeadScope as a researcher."
    >
      {error ? (
        <div className="mb-6 flex items-start gap-2 border-l-2 border-danger bg-danger/10 p-3 text-[13px] text-danger" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Full name" type="text" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        <Input label="Email address" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Input label="Confirm password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />

        <p className="border-l border-border-strong pl-3 text-[12px] leading-5 text-muted">
          Use at least 12 characters with uppercase, lowercase, a number and a symbol.
        </p>

        <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      <p className="mt-7 border-t border-border-strong pt-5 text-[13px] text-muted">
        Already have an account?{' '}
        <a href="/login" className="font-semibold uppercase tracking-[1.1px] text-accent hover:text-white">
          Sign in
        </a>
      </p>
    </AuthLayout>
  );
}
