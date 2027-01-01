import type { FocusSessionView } from '@focus-flow/contracts';
import { useEffect } from 'react';

import { clock } from '../../lib/time-sync';
import { useAuth } from '../auth/auth-context';
import { announceSessionEnd } from './end-alert';
import { useCurrentFocusSession } from './focus-queries';
import { useClockSynced } from './use-server-now';

// Rings the bell (and notifies while the page is out of sight) when a session reaches its
// planned time. Two signals, whichever comes first, announce a session once:
// - the local countdown of a running solo session (W3's display clock), and
// - the server's `focus:session:updated` event for a newly completed session (solo or room),
//   which still arrives when a hidden tab's timers are slowed down by the browser (handled
//   by the one focus event listener, useFocusSessionEvents, via announceFreshCompletion).
// Neither decides anything: the server alone completes a session.

type InProgress = Extract<FocusSessionView, { status: 'in_progress' }>;

/** Milliseconds of focus left on the synced server clock, or null when it is not running. */
function msLeft(session: InProgress): number | null {
  if (session.context.kind !== 'solo' || session.runningSince === null) {
    return null;
  }
  const focusedMs =
    session.focusedSeconds * 1_000 + (clock.serverNow() - Date.parse(session.runningSince));
  return session.plannedSeconds * 1_000 - focusedMs;
}

/** Mounted once in the app layout. */
export function SessionEndAlert() {
  const { status } = useAuth();
  if (status !== 'authenticated') {
    return null;
  }
  return <Watcher />;
}

function Watcher() {
  const current = useCurrentFocusSession().data;
  const synced = useClockSynced();
  const running = current?.status === 'in_progress' ? current : null;
  // Re-plan whenever the session's timing changes (pause, resume) or the clock is measured.
  const plan =
    running === null
      ? null
      : `${running.id}:${running.runningSince ?? 'paused'}:${String(running.focusedSeconds)}:${String(synced)}`;

  useEffect(() => {
    if (running === null) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = (): void => {
      const left = msLeft(running);
      if (left === null) {
        return;
      }
      if (left <= 250) {
        // Only a session that reached its time while this page watched (or moments ago).
        if (left > -10_000) {
          announceSessionEnd({ id: running.id, taskTitle: running.task?.title ?? null });
        }
        return;
      }
      // Hidden tabs may run timers late; re-check rather than trust one long wait.
      timer = setTimeout(check, Math.min(left, 30_000));
    };
    check();
    return () => {
      clearTimeout(timer);
    };
    // `plan` stands for the parts of `running` that change the timing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  return null;
}
