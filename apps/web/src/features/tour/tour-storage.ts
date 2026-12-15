import { useSyncExternalStore } from 'react';

// The welcome tour (TR1): whether this user has seen it, remembered in this browser only
// (like the rituals, IN3 and WR4). Nothing is stored on the server.

export type TourOutcome = 'done' | 'skipped';

/** Dispatched on `window` to open the tour on demand (the account menu, the checklist). */
export const OPEN_TOUR = 'ff-open-tour';
const CHANGED = 'ff-tour-changed';

const keyOf = (userId: string): string => `ff-tour:${userId}`;

export function tourOutcome(userId: string): TourOutcome | null {
  try {
    const value = window.localStorage.getItem(keyOf(userId));
    return value === 'done' || value === 'skipped' ? value : null;
  } catch {
    return null;
  }
}

export function rememberTour(userId: string, outcome: TourOutcome): void {
  try {
    window.localStorage.setItem(keyOf(userId), outcome);
  } catch {
    // Not remembered: the tour may offer itself again on the next visit.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function openTour(): void {
  window.dispatchEvent(new Event(OPEN_TOUR));
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener('storage', listener);
  };
}

/** Whether this user has finished or skipped the tour in this browser. */
export function useTourSeen(userId: string | null): boolean {
  return useSyncExternalStore(
    subscribe,
    () => userId !== null && tourOutcome(userId) !== null,
    () => false,
  );
}
