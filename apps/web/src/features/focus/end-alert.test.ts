import { focusSessionViewSchema } from '@focus-flow/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type FakeSession, fakeSession } from '../../test/fake-focus-session-api';
import {
  announceFreshCompletion,
  announceSessionEnd,
  bellEnabled,
  notifyState,
  resetEndAlertForTests,
  setBellEnabled,
  setNotifyEnabled,
} from './end-alert';

// The bell and the notification when a session reaches its time. jsdom has neither Web
// Audio nor notifications, so both are stubbed: the test sees what would be played and shown.

/** As the real client delivers it: validated, so the ids are branded. */
const view = (session: FakeSession) => focusSessionViewSchema.parse(session);

type Shown = { title: string; options: NotificationOptions };

let shown: Shown[];
let oscillators: number;
let permission: NotificationPermission;
let visibility: DocumentVisibilityState;
let focused: boolean;

class FakeNotification {
  static get permission(): NotificationPermission {
    return permission;
  }
  static requestPermission = vi.fn(() => {
    permission = 'granted';
    return Promise.resolve(permission);
  });
  onclick: (() => void) | null = null;
  constructor(title: string, options: NotificationOptions) {
    shown.push({ title, options });
  }
  close(): void {
    // Nothing to close.
  }
}

const node = () => ({
  connect: (next?: unknown) => next ?? node(),
  gain: {
    value: 1,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  },
  frequency: { value: 0 },
  type: 'sine',
  start: vi.fn(),
  stop: vi.fn(),
});

class FakeAudioContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  createGain = () => node();
  createOscillator = () => {
    oscillators += 1;
    return node();
  };
  resume = () => Promise.resolve();
}

beforeEach(() => {
  shown = [];
  oscillators = 0;
  permission = 'granted';
  visibility = 'hidden';
  focused = false;
  vi.stubGlobal('Notification', FakeNotification);
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  vi.spyOn(document, 'hasFocus').mockImplementation(() => focused);
  document.title = 'Dashboard · Focus Flow';
  window.localStorage.clear();
  resetEndAlertForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('announcing the end of a session', () => {
  it('rings, notifies and marks the tab title while the user is in another tab', () => {
    announceSessionEnd({ id: 's1', taskTitle: 'Watch lecture 4' });

    expect(oscillators).toBeGreaterThan(0);
    expect(shown).toHaveLength(1);
    expect(shown[0]?.title).toBe('Time is up');
    expect(shown[0]?.options.body).toContain('Watch lecture 4');
    expect(document.title).toBe('⏰ Time is up · Dashboard · Focus Flow');

    // Back in the tab: the title is restored.
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(document.title).toBe('Dashboard · Focus Flow');
  });

  it('announces a session once, whichever signal comes first', () => {
    announceSessionEnd({ id: 's1', taskTitle: null });
    const rung = oscillators;
    announceSessionEnd({ id: 's1', taskTitle: null });
    expect(oscillators).toBe(rung);
    expect(shown).toHaveLength(1);
  });

  it('only rings when the user is looking at the page', () => {
    visibility = 'visible';
    focused = true;
    announceSessionEnd({ id: 's2', taskTitle: null });
    expect(oscillators).toBeGreaterThan(0);
    expect(shown).toHaveLength(0);
    expect(document.title).toBe('Dashboard · Focus Flow');
  });

  it('respects the bell and notification switches', async () => {
    setBellEnabled(false);
    await setNotifyEnabled(false);
    expect(bellEnabled()).toBe(false);
    expect(notifyState()).toBe('off');

    announceSessionEnd({ id: 's3', taskTitle: null });
    expect(oscillators).toBe(0);
    expect(shown).toHaveLength(0);
  });

  it('asks the browser for permission when notifications are turned on', async () => {
    permission = 'default';
    expect(notifyState()).toBe('not-asked');
    await setNotifyEnabled(true);
    expect(FakeNotification.requestPermission).toHaveBeenCalled();
    expect(notifyState()).toBe('on');
  });

  it('reports notifications blocked by the browser', () => {
    permission = 'denied';
    expect(notifyState()).toBe('blocked');
    announceSessionEnd({ id: 's4', taskTitle: null });
    expect(shown).toHaveLength(0);
  });

  it('takes a fresh completion from the server as the end, but not a check-in or an old copy', () => {
    const now = new Date().toISOString();
    const completed = fakeSession({ status: 'completed', endedAt: now, checkIn: null, task: null });
    announceFreshCompletion(view(completed));
    expect(shown).toHaveLength(1);

    const checkedIn = fakeSession({
      status: 'completed',
      endedAt: now,
      checkIn: { outcome: 'done', note: null, quality: null, recordedAt: now },
      task: null,
    });
    const oldCopy = fakeSession({
      status: 'completed',
      endedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
      checkIn: null,
      task: null,
    });
    const abandoned = fakeSession({
      status: 'abandoned',
      abandonReason: 'stopped',
      endedAt: now,
      focusedSeconds: 60,
      checkIn: null,
      task: null,
    });
    for (const session of [checkedIn, oldCopy, abandoned]) {
      announceFreshCompletion(view(session));
    }
    expect(shown).toHaveLength(1);
  });
});
