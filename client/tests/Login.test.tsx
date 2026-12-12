import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Login from '../src/pages/Login.tsx';
import { api, setAccessToken } from '../src/lib/api.ts';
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

function renderLogin() {
  return render(
    <BrowserRouter>
      <AuthProvider>
        <Login />
      </AuthProvider>
    </BrowserRouter>,
  );
}

describe('Login page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAccessToken(null);
  });

  it('renders the sign-in form', () => {
    renderLogin();
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('shows an error when email and password are empty', async () => {
    renderLogin();
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Email and password are required.',
      );
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('calls api.post with credentials and stores the token on success', async () => {
    (api.post as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: {
        user: { id: 'u1', email: 'a@b.com', role: 'RESEARCHER' },
        accessToken: 'access.token.value',
      },
    });

    renderLogin();
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'a@b.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'SecurePass1!' },
    });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/login', {
        email: 'a@b.com',
        password: 'SecurePass1!',
      });
    });
    expect(setAccessToken).toHaveBeenCalledWith('access.token.value');
  });

  it('shows an error message on failed login', async () => {
    const error = new Error('Invalid email or password.');
    (error as any).status = 401;
    (api.post as ReturnType<typeof vi.fn>).mockRejectedValue(error);

    renderLogin();
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'a@b.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrong' },
    });
    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid email or password.',
      );
    });
  });
});
