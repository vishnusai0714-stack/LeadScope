import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Register from '../src/pages/Register.tsx';
import { api } from '../src/lib/api.ts';
import { AuthProvider } from '../src/hooks/useAuth.ts';

vi.mock(import('../src/lib/api.ts'), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      ...actual.api,
      post: vi.fn(),
    },
    setAccessToken: vi.fn(actual.setAccessToken),
  };
});

function renderRegister() {
  return render(
    <BrowserRouter>
      <AuthProvider>
        <Register />
      </AuthProvider>
    </BrowserRouter>,
  );
}

describe('Register page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the registration form', () => {
    renderRegister();
    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('shows validation errors for empty fields', async () => {
    renderRegister();
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Full name is required.');
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rejects an invalid email', async () => {
    renderRegister();
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Test User' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'not-an-email' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'SecurePass1!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'SecurePass1!' },
    });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Enter a valid email address.',
      );
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rejects a weak password', async () => {
    renderRegister();
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Test User' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'a@b.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'weak' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'weak' },
    });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Password must be at least 12 characters.',
      );
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rejects mismatched passwords', async () => {
    renderRegister();
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Test User' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'a@b.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'SecurePass1!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'SecurePass2!' },
    });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Passwords do not match.',
      );
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('calls api.post on valid submission', async () => {
    (api.post as ReturnType<typeof vi.fn>).mockResolvedValue({ data: {} });

    renderRegister();
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Test User' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'a@b.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'SecurePass1!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'SecurePass1!' },
    });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/register', {
        fullName: 'Test User',
        email: 'a@b.com',
        password: 'SecurePass1!',
        confirmPassword: 'SecurePass1!',
      });
    });
  });
});
