import {
  type FocusSessionUpdatedEvent,
  focusSessionUpdatedEventSchema,
} from '@focus-flow/contracts';
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type FakeSession, fakeSession } from '../../test/fake-focus-session-api';
import { renderFocusApp, startFocusWorld } from '../../test/focus-route';
import { resetPendingRefresh } from '../auth/auth-client';
import { clearAccessToken } from '../auth/token-store';
import type * as EndAlert from './end-alert';
import { announceFreshCompletion, announceSessionEnd } from './end-alert';

// When a session reaches its time the app announces it (bell, notification), from the
// local countdown or the server's completion event, whichever comes first.

vi.mock('./end-alert', async (importOriginal) => {
  const actual = await importOriginal<typeof EndAlert>();
  return { ...actual, announceSessionEnd: vi.fn(), announceFreshCompletion: vi.fn() };
});

const announced = vi.mocked(announceSessionEnd);
const fromEvent = vi.mocked(announceFreshCompletion);

beforeEach(() => {
  announced.mockClear();
  fromEvent.mockClear();
});

afterEach(() => {
  clearAccessToken();
  resetPendingRefresh();
});

const eventFor = (session: FakeSession): FocusSessionUpdatedEvent =>
  focusSessionUpdatedEventSchema.parse({ session });

function seedRunning(world: ReturnType<typeof startFocusWorld>, focusedSeconds: number) {
  const now = new Date().toISOString();
  const session = fakeSession({
    status: 'in_progress',
    plannedSeconds: 60,
    focusedSeconds,
    startedAt: now,
    runningSince: now,
    task: null,
  });
  world.focusApi.sessions.unshift(session);
  return session;
}

describe('the end of a session', () => {
  it('is announced when the local countdown reaches zero', async () => {
    const world = startFocusWorld();
    const session = seedRunning(world, 58);
    renderFocusApp();
    await screen.findByText('Running');
    expect(announced).not.toHaveBeenCalled();

    await waitFor(
      () => {
        expect(announced).toHaveBeenCalledWith({ id: session.id, taskTitle: null });
      },
      { timeout: 5_000 },
    );
  });

  it('is not announced for a paused session', async () => {
    const world = startFocusWorld();
    seedRunning(world, 59);
    const paused = world.focusApi.sessions[0] as FakeSession;
    world.focusApi.sessions[0] = { ...paused, runningSince: null } as FakeSession;
    renderFocusApp();
    await screen.findByText('Paused');
    await act(() => new Promise((resolve) => setTimeout(resolve, 1_500)));
    expect(announced).not.toHaveBeenCalled();
  });

  it('passes every server event to the completion check', async () => {
    const world = startFocusWorld();
    seedRunning(world, 0);
    const { realtime } = renderFocusApp();
    await screen.findByText('Running');

    const completed = world.focusApi.completeCurrent();
    act(() => {
      realtime.emitFocusSessionUpdated(eventFor(completed));
    });
    expect(fromEvent).toHaveBeenCalledWith(expect.objectContaining({ id: completed.id }));
  });
});
