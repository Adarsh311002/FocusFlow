import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resetPendingRefresh } from '../features/auth/auth-client';
import { AuthProvider } from '../features/auth/auth-context';
import { clearAccessToken } from '../features/auth/token-store';
import { stubFetch } from '../test/api-stub';
import { createFakeTaskApi } from '../test/fake-task-api';
import { createTestQueryClient } from '../test/query-client';
import { NotFoundPage } from './not-found';

// An address that is not a page shows a way back, for signed-in and signed-out visitors.

afterEach(() => {
  vi.unstubAllGlobals();
  clearAccessToken();
  resetPendingRefresh();
});

function renderAt(path: string, signedIn: boolean): void {
  const api = createFakeTaskApi();
  stubFetch((request) =>
    signedIn || !request.url.endsWith('/auth/refresh')
      ? api.handle(request)
      : new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'No.' } }), {
          status: 401,
        }),
  );
  const rootRoute = createRootRoute({ notFoundComponent: NotFoundPage });
  const home = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => null });
  const router = createRouter({
    routeTree: rootRoute.addChildren([home]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('the not-found page', () => {
  it('sends a signed-in user back to the dashboard', async () => {
    renderAt('/no-such-page', true);
    const link = await screen.findByRole('link', { name: 'Back to your dashboard' });
    expect(link.getAttribute('href')).toBe('/dashboard');
  });

  it('sends a visitor to the start page or the sign-in page', async () => {
    renderAt('/no-such-page', false);
    const start = await screen.findByRole('link', { name: 'Back to the start' });
    expect(start.getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
    expect(screen.getByRole('heading', { name: /leads nowhere/ })).not.toBeNull();
  });
});
