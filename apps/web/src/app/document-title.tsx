import { useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';

import { useCachedCurrentFocusSession } from '../features/focus/focus-queries';
import { formatClock, remainingSecondsAt } from '../features/focus/focus-time';
import { useServerNowMs } from '../features/focus/use-server-now';

// The browser tab's title: a screen reader announces it when the page changes, and it tells
// many open tabs apart. While a solo session runs it also carries the countdown, so the
// time can be read from any other tab.

const APP = 'Focus Flow';

const PAGE_TITLES: readonly (readonly [string, string])[] = [
  ['/dashboard', 'Dashboard'],
  ['/review', 'Review'],
  ['/rooms', 'Rooms'],
  ['/deep-focus', 'Deep Focus'],
  ['/goals', 'Goals'],
  ['/forest', 'Your forest'],
  ['/buddies', 'Focus buddies'],
  ['/settings', 'Settings'],
  ['/status', 'System status'],
  ['/login', 'Sign in'],
  ['/signup', 'Create your account'],
];

/** The page's own name for a path; `null` for the landing page. */
export function pageTitleOf(pathname: string): string | null {
  const match = PAGE_TITLES.find(([path]) => pathname === path || pathname.startsWith(`${path}/`));
  if (match !== undefined) {
    return match[1];
  }
  return pathname === '/' ? null : 'Page not found';
}

/** `sessionText` is the running countdown (or "Paused") while a solo session is going. */
export function titleFor(pathname: string, sessionText: string | null): string {
  if (sessionText !== null) {
    return `${sessionText} · ${APP}`;
  }
  const page = pageTitleOf(pathname);
  return page === null ? `${APP}: a quiet place to do your best work` : `${page} · ${APP}`;
}

/** Renders nothing; keeps `document.title` right. Mounted once in the app shell. */
export function DocumentTitle() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const session = useCachedCurrentFocusSession();
  const nowMs = useServerNowMs();
  let sessionText: string | null = null;
  if (session?.status === 'in_progress') {
    sessionText =
      session.runningSince === null ? 'Paused' : formatClock(remainingSecondsAt(session, nowMs));
  }
  useEffect(() => {
    document.title = titleFor(pathname, sessionText);
  }, [pathname, sessionText]);
  return null;
}
