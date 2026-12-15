import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router';

import { LoginPage } from '../features/auth/login-page';
import { RequireAuth } from '../features/auth/require-auth';
import { SignupPage } from '../features/auth/signup-page';
import { DashboardPage } from '../features/dashboard/dashboard-page';
import { DeepFocusPage } from '../features/deep-focus/deep-focus-page';
import { ForestPage } from '../features/forest/forest-page';
import { GoalsPage } from '../features/goals/goals-page';
import { LandingPage } from '../features/landing/landing-page';
import { ReviewPage } from '../features/review/review-page';
import { RoomPage } from '../features/rooms/room-page';
import { RoomsPage } from '../features/rooms/rooms-page';
import { SettingsPage } from '../features/settings/settings-page';
import { SystemStatus } from '../features/system/system-status';
import { BuddiesPage } from '../features/together/buddies-page';
import { ErrorPage } from './error-page';
import { NotFoundPage } from './not-found';
import { RootLayout } from './root-layout';

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
  errorComponent: ErrorPage,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: LandingPage,
});

const statusRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/status',
  component: SystemStatus,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/signup',
  component: SignupPage,
});

/**
 * Guarded in the component rather than in `beforeLoad`: the session is only known after
 * the refresh-on-load probe resolves, and `RequireAuth` can render a loading state while
 * it does. A `beforeLoad` redirect would have to either block navigation or guess.
 */
function ProtectedDashboard() {
  return (
    <RequireAuth>
      <DashboardPage />
    </RequireAuth>
  );
}

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: ProtectedDashboard,
});

/** The review step of the loop (Phase 5): history and summary, guarded like the dashboard. */
function ProtectedReview() {
  return (
    <RequireAuth>
      <ReviewPage />
    </RequireAuth>
  );
}

const reviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/review',
  component: ProtectedReview,
});

/** Rooms (Phase 6): my rooms, create and join, then one room live. Guarded like the rest. */
function ProtectedRooms() {
  return (
    <RequireAuth>
      <RoomsPage />
    </RequireAuth>
  );
}

function ProtectedRoom() {
  return (
    <RequireAuth>
      <RoomPage />
    </RequireAuth>
  );
}

const roomsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms',
  component: ProtectedRooms,
});

const roomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms/$roomId',
  component: ProtectedRoom,
});

/** Settings (ST4): profile, focus defaults and this device. */
function ProtectedSettings() {
  return (
    <RequireAuth>
      <SettingsPage />
    </RequireAuth>
  );
}

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: ProtectedSettings,
});

/** Deep Focus (DF1–DF5): its own tab. */
function ProtectedDeepFocus() {
  return (
    <RequireAuth>
      <DeepFocusPage />
    </RequireAuth>
  );
}

const deepFocusRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/deep-focus',
  component: ProtectedDeepFocus,
});

/** Grow your forest (GF6). */
function ProtectedForest() {
  return (
    <RequireAuth>
      <ForestPage />
    </RequireAuth>
  );
}

const forestRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/forest',
  component: ProtectedForest,
});

/** Goals (GL5). */
function ProtectedGoals() {
  return (
    <RequireAuth>
      <GoalsPage />
    </RequireAuth>
  );
}

const goalsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/goals',
  component: ProtectedGoals,
});

/** Focus buddies (BD5). */
function ProtectedBuddies() {
  return (
    <RequireAuth>
      <BuddiesPage />
    </RequireAuth>
  );
}

const buddiesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/buddies',
  component: ProtectedBuddies,
});

// Code-based route tree: no file-based routing and no generated route file (plan I4).
const routeTree = rootRoute.addChildren([
  indexRoute,
  statusRoute,
  loginRoute,
  signupRoute,
  dashboardRoute,
  reviewRoute,
  roomsRoute,
  roomRoute,
  settingsRoute,
  deepFocusRoute,
  forestRoute,
  goalsRoute,
  buddiesRoute,
]);

export const router = createRouter({ routeTree, defaultErrorComponent: ErrorPage });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
