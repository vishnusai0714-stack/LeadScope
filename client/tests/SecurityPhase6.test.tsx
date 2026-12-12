import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../src/hooks/useAuth.ts';
import { api } from '../src/lib/api.ts';
import { safeExternalUrl } from '../src/lib/utils.ts';

vi.mock(import('../src/lib/api.ts'), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      ...actual.api,
      post: vi.fn(),
    },
  };
});

function LogoutProbe() {
  const { logout } = useAuth();
  return (
    <button type="button" onClick={() => void logout()}>
      Sign out
    </button>
  );
}

describe('Phase 6 client security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('accepts only http and https external URLs', () => {
    expect(safeExternalUrl('https://example.com/path')).toBe('https://example.com/path');
    expect(safeExternalUrl('http://example.com')).toBe('http://example.com/');
    expect(safeExternalUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(safeExternalUrl('not a url')).toBeUndefined();
    expect(safeExternalUrl(null)).toBeUndefined();
  });

  it('calls the server logout endpoint before clearing the local session', async () => {
    (api.post as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { message: 'Signed out' } });

    render(
      <AuthProvider>
        <LogoutProbe />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/logout');
    });
    expect(localStorage.getItem('leadscope_access_token')).toBeNull();
  });
});
