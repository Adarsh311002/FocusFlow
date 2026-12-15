import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { jsonResponse, stubFetch } from '../../test/api-stub';
import { emptyInsights } from '../../test/fake-focus-session-api';
import { createFocusWorld, renderFocusApp } from '../../test/focus-route';
import { resetPendingRefresh } from '../auth/auth-client';
import { clearAccessToken } from '../auth/token-store';
import { TOUR_STEPS } from './tour-steps';
import { openTour } from './tour-storage';

// The welcome tour (TR1–TR4) and the Getting started checklist (TR5) inside the real shell.

const tourDialog = () => screen.queryByRole('dialog', { name: TOUR_STEPS[0].title });
const RITUAL = /What would make today/;

/** The focus world, plus empty room and goal lists for the checklist. */
function startWorld(options: { history?: boolean } = {}) {
  const world = createFocusWorld();
  const calls = stubFetch((request) => {
    const url = new URL(request.url, 'http://localhost');
    const path = url.pathname;
    const from = url.searchParams.get('from') ?? '';
    const to = url.searchParams.get('to') ?? '';
    // Only the year the tour and checklist read: last week stays empty, so the weekly
    // review (WR4) skips like it does for a new user and the daily intention comes next.
    const yearLong = Date.parse(to) - Date.parse(from) > 300 * 86_400_000;
    if (options.history === true && yearLong && path.endsWith('/focus-sessions/insights')) {
      // Someone who has focused before: one completed session in the range.
      const body = emptyInsights({
        from: url.searchParams.get('from') ?? '',
        to: url.searchParams.get('to') ?? '',
        tz: url.searchParams.get('tz') ?? 'UTC',
      });
      return jsonResponse(200, {
        ...body,
        totals: { ...body.totals, sessionCount: 1, completedCount: 1 },
        streak: { ...body.streak, longest: 1 },
      });
    }
    if (path.endsWith('/rooms')) {
      return jsonResponse(200, { rooms: [] });
    }
    if (path.endsWith('/goals')) {
      return jsonResponse(200, { goals: [] });
    }
    return world.handle(request);
  });
  return { ...world, calls };
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAccessToken();
  resetPendingRefresh();
  window.localStorage.clear();
});

async function walkToTheEnd(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Show me around' }));
  for (let step = 1; step < TOUR_STEPS.length - 1; step += 1) {
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  }
}

describe('the welcome tour', () => {
  it('opens for a brand-new user before the daily intention, which follows it', async () => {
    startWorld();
    renderFocusApp({ prompts: true });

    expect(await screen.findByRole('dialog', { name: 'Welcome to Focus Flow' })).not.toBeNull();
    expect(screen.queryByRole('dialog', { name: RITUAL })).toBeNull();

    await walkToTheEnd();
    const last = TOUR_STEPS[TOUR_STEPS.length - 1];
    expect(screen.getByRole('dialog', { name: last?.title ?? '' })).not.toBeNull();
    expect(
      screen.getByText(`Step ${String(TOUR_STEPS.length)} of ${String(TOUR_STEPS.length)}`),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Let’s begin' }));

    expect(Object.values(window.localStorage).filter((value) => value === 'done')).toHaveLength(1);
    // Only now the daily intention asks.
    expect(await screen.findByRole('dialog', { name: RITUAL })).not.toBeNull();
  });

  it('spotlights each part of the app, moving back and forward', async () => {
    startWorld();
    renderFocusApp({ prompts: true });

    fireEvent.click(await screen.findByRole('button', { name: 'Show me around' }));
    expect(screen.getByRole('dialog', { name: 'Decide, then focus' })).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('dialog', { name: 'Deep Focus' })).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('dialog', { name: 'Decide, then focus' })).not.toBeNull();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog', { name: 'Deep Focus' })).not.toBeNull();
  });

  it('is skipped with Esc, remembered, and not shown again', async () => {
    startWorld();
    const { unmount } = renderFocusApp({ prompts: true });
    await screen.findByRole('dialog', { name: 'Welcome to Focus Flow' });

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(tourDialog()).toBeNull();
    });
    expect(Object.values(window.localStorage)).toContain('skipped');

    unmount();
    renderFocusApp({ prompts: true });
    await screen.findByRole('dialog', { name: RITUAL });
    expect(tourDialog()).toBeNull();
  });

  it('does not open by itself for someone with focus history, but can be replayed', async () => {
    startWorld({ history: true });
    renderFocusApp({ prompts: true });
    await screen.findByRole('dialog', { name: RITUAL });
    expect(tourDialog()).toBeNull();

    // Out of the way, then the account menu's "Take the tour".
    fireEvent.click(screen.getByRole('button', { name: 'Not today' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Account:/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Take the tour' }));
    expect(await screen.findByRole('dialog', { name: 'Welcome to Focus Flow' })).not.toBeNull();
  });

  it('opens on demand without the rituals too', async () => {
    startWorld({ history: true });
    renderFocusApp();
    await screen.findByRole('button', { name: /^Account:/ });
    act(() => {
      openTour();
    });
    expect(await screen.findByRole('dialog', { name: 'Welcome to Focus Flow' })).not.toBeNull();
  });
});

describe('getting started', () => {
  it('lists first steps, ticks off what is done, and can be hidden', async () => {
    startWorld({ history: true });
    renderFocusApp();

    const card = await screen.findByRole('region', { name: 'Find your way around' });
    expect(within(card).getByText('1 of 6 done')).not.toBeNull();
    expect(
      within(card).getByRole('listitem', { name: /first focus session, done/ }),
    ).not.toBeNull();
    expect(
      within(card).getByRole('listitem', { name: /Take the quick tour, not done/ }),
    ).not.toBeNull();
    expect(within(card).getByRole('link', { name: 'Open Deep Focus' }).getAttribute('href')).toBe(
      '/deep-focus',
    );

    fireEvent.click(within(card).getByRole('button', { name: 'Start the tour' }));
    expect(await screen.findByRole('dialog', { name: 'Welcome to Focus Flow' })).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(within(card).getByText('2 of 6 done')).not.toBeNull();
    });

    fireEvent.click(within(card).getByRole('button', { name: 'Hide this' }));
    expect(screen.queryByRole('region', { name: 'Find your way around' })).toBeNull();
  });
});
