import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Button } from '../components/ui/button.js';
import { Input } from '../components/ui/input.js';
import { Card } from '../components/ui/card.js';
import { AlertCircle, Mail, Lock, User, ChevronRight } from 'lucide-react';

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
    <div className="flex min-h-screen flex-col items-center justify-center px-6">
      <Card padding="lg" className="w-full max-w-md">
        <div className="flex items-center gap-2 mb-8">
          <div className="rounded-lg p-2 bg-accent text-stone-900">
            <User className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-display font-semibold text-[18px] leading-none text-ink">LeadScope</span>
        </div>

        <h2 className="mb-2 font-display text-[20px] leading-none text-ink">Create account</h2>
        <p className="mb-6 text-muted">Join LeadScope as a researcher.</p>

        {error ? (
          <div className="mb-5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-[13px] text-danger" role="alert">
            <AlertCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full name" type="text" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <Input label="Email address" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <Input label="Confirm password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />

          <p className="text-[12px] text-muted/80 leading-relaxed">
            Password must be at least 12 characters and include an uppercase letter, a lowercase letter, a number, and a special character.
          </p>

          <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <p className="mt-6 text-[13px] text-muted">
          Already have an account?{' '}
          <a href="/login" className="text-accent hover:text-accent-hover underline underline-offset-2">Sign in</a>
        </p>
      </Card>
    </div>
  );
}
