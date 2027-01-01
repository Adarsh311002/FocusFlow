// When a focus session reaches its planned time, the user may be in another tab or app (a
// course video, the docs). This rings a short bell and, while the page is out of sight,
// shows a system notification. It only tells the user; the server alone decides how the
// session ended (W3), so nothing here completes or changes a session.
//
// Both are best effort: a browser without Web Audio or notifications simply goes without.
// The choices are kept per device in localStorage.

import type { FocusSessionView } from '@focus-flow/contracts';

import { clock } from '../../lib/time-sync';

const BELL_KEY = 'ff-end-bell';
const NOTIFY_KEY = 'ff-end-notify';
const ALERTED_KEY = 'ff-end-alerted';
const TITLE_PREFIX = '⏰ Time is up · ';

/** Announced sessions, when localStorage is unavailable. */
const alertedHere = new Set<string>();

const listeners = new Set<() => void>();

function changed(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeEndAlert(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== 'off';
  } catch {
    return true;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    window.localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    // Not remembered on this device.
  }
  changed();
}

/** Whether the bell rings when a session reaches its time (on unless turned off). */
export function bellEnabled(): boolean {
  return readFlag(BELL_KEY);
}

export function setBellEnabled(on: boolean): void {
  writeFlag(BELL_KEY, on);
}

export type NotifyState = 'on' | 'off' | 'blocked' | 'unsupported' | 'not-asked';

function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** What the notification switch shows: the user's choice and the browser's permission. */
export function notifyState(): NotifyState {
  if (!notificationsSupported()) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') {
    return 'blocked';
  }
  if (!readFlag(NOTIFY_KEY)) {
    return 'off';
  }
  return Notification.permission === 'granted' ? 'on' : 'not-asked';
}

/** Turns notifications on (asking the browser if needed; call it from a click) or off. */
export async function setNotifyEnabled(on: boolean): Promise<void> {
  if (!on) {
    writeFlag(NOTIFY_KEY, false);
    return;
  }
  writeFlag(NOTIFY_KEY, true);
  if (notificationsSupported() && Notification.permission === 'default') {
    try {
      await Notification.requestPermission();
    } catch {
      // An old browser or a policy: stays "not asked".
    }
    changed();
  }
}

// ---- The bell ---------------------------------------------------------------------------

let audio: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof AudioContext === 'undefined') {
    return null;
  }
  audio ??= new AudioContext();
  if (audio.state === 'suspended') {
    void audio.resume().catch(() => undefined);
  }
  return audio;
}

/**
 * Called from the click that starts a session: browsers only let a page make sound after
 * the user interacted with it, so the audio is unlocked now for the bell at the end. It
 * also asks once for notification permission, unless the user turned notifications off.
 */
export function primeEndAlert(): void {
  context();
  if (notificationsSupported() && Notification.permission === 'default' && readFlag(NOTIFY_KEY)) {
    Notification.requestPermission().then(changed, () => undefined);
  }
}

/** Three soft strikes of a synthesized bell (about four seconds; nothing is downloaded). */
export function ringBell(): void {
  const ctx = context();
  if (ctx === null) {
    return;
  }
  const master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
  // A bell's partials: the fundamental and a few inharmonic overtones, each decaying.
  const partials = [
    { ratio: 1, gain: 1, decay: 2.4 },
    { ratio: 2.76, gain: 0.45, decay: 1.4 },
    { ratio: 5.4, gain: 0.22, decay: 0.8 },
    { ratio: 8.93, gain: 0.1, decay: 0.5 },
  ];
  for (const [index, offset] of [0, 1.1, 2.2].entries()) {
    const at = ctx.currentTime + 0.05 + offset;
    const base = index === 2 ? 659.25 : 880; // A5, A5, then E5: a gentle "done".
    for (const partial of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = base * partial.ratio;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(partial.gain, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + partial.decay);
      osc.connect(gain).connect(master);
      osc.start(at);
      osc.stop(at + partial.decay + 0.05);
    }
  }
}

// ---- The alert --------------------------------------------------------------------------

/**
 * Remembers which session was already announced, shared by the tabs of this browser, so
 * the local countdown and the server's event (whichever comes first) announce it once.
 * Returns false when it was already announced.
 */
function markAlerted(sessionId: string): boolean {
  try {
    if (window.localStorage.getItem(ALERTED_KEY) === sessionId) {
      return false;
    }
    window.localStorage.setItem(ALERTED_KEY, sessionId);
    return true;
  } catch {
    if (alertedHere.has(sessionId)) {
      return false;
    }
    alertedHere.add(sessionId);
    return true;
  }
}

function pageOutOfSight(): boolean {
  return document.visibilityState !== 'visible' || !document.hasFocus();
}

/** Marks the tab title until the user comes back, so the right tab is easy to find. */
function flagTitle(): void {
  if (document.title.startsWith(TITLE_PREFIX)) {
    return;
  }
  const original = document.title;
  document.title = TITLE_PREFIX + original;
  const restore = (): void => {
    if (document.visibilityState === 'visible') {
      if (document.title.startsWith(TITLE_PREFIX)) {
        document.title = document.title.slice(TITLE_PREFIX.length);
      }
      document.removeEventListener('visibilitychange', restore);
      window.removeEventListener('focus', restore);
    }
  };
  document.addEventListener('visibilitychange', restore);
  window.addEventListener('focus', restore);
}

/** Announces that a session reached its time: the bell, and a notification when away. */
export function announceSessionEnd(session: {
  readonly id: string;
  readonly taskTitle: string | null;
}): void {
  if (!markAlerted(session.id)) {
    return;
  }
  if (bellEnabled()) {
    ringBell();
  }
  if (!pageOutOfSight()) {
    return;
  }
  flagTitle();
  if (notifyState() !== 'on') {
    return;
  }
  try {
    const notification = new Notification('Time is up', {
      body:
        session.taskTitle === null
          ? 'Your focus session is complete. Come back to record how it went.'
          : `“${session.taskTitle}”: your focus session is complete.`,
      tag: `ff-session-end-${session.id}`,
      icon: '/favicon.svg',
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // Some browsers (Android Chrome) only allow notifications from a service worker.
  }
}

/** A completion event older than this is a late copy, not news (a reconnect, a re-read). */
const FRESH_COMPLETION_MS = 2 * 60_000;

/**
 * For a `focus:session:updated` event: announces a fresh completion (solo or room). A
 * check-in sends the completed session again, with its check-in: that is not an ending.
 */
export function announceFreshCompletion(session: FocusSessionView): void {
  if (
    session.status === 'completed' &&
    session.checkIn === null &&
    clock.serverNow() - Date.parse(session.endedAt) < FRESH_COMPLETION_MS
  ) {
    announceSessionEnd({ id: session.id, taskTitle: session.task?.title ?? null });
  }
}

/** Test seam: forgets what was announced and the audio context. */
export function resetEndAlertForTests(): void {
  alertedHere.clear();
  audio = null;
}
