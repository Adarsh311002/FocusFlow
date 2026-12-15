import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';

import { buttonClass } from '../../ui/primitives';
import { useAuth } from '../auth/auth-context';
import { useGoals } from '../goals/goals-data';
import { useRoomList } from '../rooms/room-queries';
import { useYearInsights } from './tour-insights';
import { openTour, useTourSeen } from './tour-storage';

// Getting started (TR5): a dashboard checklist of first steps, each ticked off from what the
// user has actually done (read from the existing APIs, nothing new is stored on the server).
// It goes away once everything is done, or when hidden (remembered in this browser only).

const HIDDEN_KEY = (userId: string): string => `ff-getting-started:${userId}`;

function isHidden(userId: string): boolean {
  try {
    return window.localStorage.getItem(HIDDEN_KEY(userId)) === 'hidden';
  } catch {
    return false;
  }
}

function hide(userId: string): void {
  try {
    window.localStorage.setItem(HIDDEN_KEY(userId), 'hidden');
  } catch {
    // Hidden for this visit only.
  }
}

type Item = {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly done: boolean;
  readonly action?: ReactNode;
};

const ACTION =
  'inline-block py-1.5 text-sm text-focus underline underline-offset-4 hover:brightness-110';

function startFirstSession(): void {
  const field = document.getElementById('focus-intention');
  if (field !== null) {
    field.scrollIntoView({ block: 'center', behavior: 'smooth' });
    field.focus({ preventScroll: true });
  }
}

export function GettingStarted() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const tourSeen = useTourSeen(userId);
  const insights = useYearInsights();
  const rooms = useRoomList();
  const goals = useGoals();
  const [hidden, setHidden] = useState(() => userId !== null && isHidden(userId));

  if (userId === null || hidden || !insights.isSuccess || !rooms.isSuccess || !goals.isSuccess) {
    return null;
  }

  const { totals, streak, checkIns, deepFocus } = insights.data;
  const items: Item[] = [
    {
      id: 'tour',
      label: 'Take the quick tour',
      hint: 'A one-minute walk through every part of Focus Flow.',
      done: tourSeen,
      action: (
        <button type="button" className={ACTION} onClick={openTour}>
          Start the tour
        </button>
      ),
    },
    {
      id: 'session',
      label: 'Complete your first focus session',
      hint: 'Name one thing, pick 25 minutes and stay until the timer ends.',
      done: totals.completedCount > 0 || streak.longest > 0,
      action: (
        <button type="button" className={ACTION} onClick={startFirstSession}>
          Start one now
        </button>
      ),
    },
    {
      id: 'check-in',
      label: 'Record how it went',
      hint: 'When a session ends, answer “Did you finish?”. That is your progress.',
      done: checkIns.done + checkIns.progress + checkIns.stuck > 0,
    },
    {
      id: 'goal',
      label: 'Set a goal',
      hint: 'A bigger outcome your tasks add up to.',
      done: goals.data.length > 0,
      action: (
        <Link to="/goals" className={ACTION}>
          Add a goal
        </Link>
      ),
    },
    {
      id: 'room',
      label: 'Focus with others',
      hint: 'Create a room or join one with a code.',
      done: rooms.data.length > 0,
      action: (
        <Link to="/rooms" className={ACTION}>
          Open Rooms
        </Link>
      ),
    },
    {
      id: 'deep',
      label: 'Try Deep Focus',
      hint: 'Full screen, no tab switching, calming sounds.',
      done: deepFocus.sessions > 0,
      action: (
        <Link to="/deep-focus" className={ACTION}>
          Open Deep Focus
        </Link>
      ),
    },
  ];

  const doneCount = items.filter((item) => item.done).length;
  if (doneCount === items.length) {
    return null;
  }

  return (
    <section
      aria-labelledby="getting-started-heading"
      className="space-y-5 rounded-[2rem] border border-line bg-surface p-6 shadow-card backdrop-blur-xl md:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.3em] text-focus uppercase">Getting started</p>
          <h3 id="getting-started-heading" className="font-display mt-2 text-3xl">
            Find your way around
          </h3>
        </div>
        <button
          type="button"
          className={buttonClass('ghost', 'text-xs')}
          onClick={() => {
            hide(userId);
            setHidden(true);
          }}
        >
          Hide this
        </button>
      </div>
      <div>
        <p className="text-sm text-muted">
          {`${String(doneCount)} of ${String(items.length)} done`}
        </p>
        <div
          role="progressbar"
          aria-label="Getting started progress"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={doneCount}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full rounded-full bg-focus transition-all"
            style={{ width: `${String((doneCount / items.length) * 100)}%` }}
          />
        </div>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.id}
            aria-label={`${item.label}, ${item.done ? 'done' : 'not done yet'}`}
            className={`flex gap-3 rounded-2xl border p-4 ${item.done ? 'border-line bg-surface/50' : 'border-line bg-surface'}`}
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs ${item.done ? 'bg-focus text-focus-ink' : 'border border-line'}`}
            >
              {item.done ? '✓' : ''}
            </span>
            <div className="space-y-1">
              <p className={`text-sm font-medium ${item.done ? 'text-muted line-through' : ''}`}>
                {item.label}
              </p>
              {!item.done && <p className="text-xs text-muted">{item.hint}</p>}
              {!item.done && item.action}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
