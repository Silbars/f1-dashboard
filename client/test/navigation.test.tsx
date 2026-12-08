import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { closeMenuOnNavigation } from '../src/components/Layout';
import LoginPage from '../src/pages/LoginPage';
import RegisterPage from '../src/pages/RegisterPage';
import { loginPath, readReturnTo } from '../src/lib/returnTo';

function renderWithRouter(element: React.ReactNode, initialEntry: string) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[initialEntry]}>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('login return destinations', () => {
  it('preserves an internal path, query and hash', () => {
    expect(readReturnTo('?returnTo=%2Freplay%3Fseason%3D2025%23timing')).toBe('/replay?season=2025#timing');
    expect(loginPath('/replay?season=2025#timing')).toBe('/login?returnTo=%2Freplay%3Fseason%3D2025%23timing');
  });

  it.each([
    'https://evil.example/account',
    '//evil.example/account',
    '/\\evil.example/account',
    'javascript:alert(1)',
  ])('rejects unsafe return target %s', (target) => {
    expect(readReturnTo(`?returnTo=${encodeURIComponent(target)}`)).toBe('/');
  });

  it('uses the direct-login default when no destination is supplied', () => {
    expect(readReturnTo('')).toBe('/');
    expect(renderWithRouter(<LoginPage />, '/login')).toContain('href="/register"');
  });

  it('hands the destination from login to registration and back', () => {
    const login = renderWithRouter(<LoginPage />, '/login?returnTo=%2Fresults%3Fseason%3D2025');
    const register = renderWithRouter(<RegisterPage />, '/register?returnTo=%2Fresults%3Fseason%3D2025');
    expect(login).toContain('href="/register?returnTo=%2Fresults%3Fseason%3D2025"');
    expect(register).toContain('href="/login?returnTo=%2Fresults%3Fseason%3D2025"');
  });
});

describe('mobile account navigation', () => {
  it('dismisses the drawer when an account link is activated', () => {
    let closed = false;
    const onClick = closeMenuOnNavigation(() => {
      closed = true;
    });

    onClick();

    expect(closed).toBe(true);
  });
});
