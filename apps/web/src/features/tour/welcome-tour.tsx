import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { buttonClass } from '../../ui/primitives';
import { useAuth } from '../auth/auth-context';
import { usePromptState } from '../intention/intention-ritual';
import { useYearInsights } from './tour-insights';
import { TOUR_STEPS, type TourStep } from './tour-steps';
import { OPEN_TOUR, rememberTour, type TourOutcome, useTourSeen } from './tour-storage';

// The welcome tour (TR1–TR4): a guided walk through the app that spotlights one part at a
// time. It opens by itself for a brand-new user (no focus session yet, not seen in this
// browser), before the daily intention, which waits for it; anyone can replay it from the
// account menu or the dashboard checklist. Display only: it never changes stored data.

/** A short breath before the tour appears, so the page settles first (like the rituals). */
const APPEAR_AFTER_MS = 700;
const MEASURE_EVERY_MS = 200;
const GUTTER = 16;
const CARD_WIDTH = 380;
const PADDING = 8;

type Box = { top: number; left: number; width: number; height: number };

function visibleBox(anchor: string): Box | null {
  const element = document.querySelector(`[data-tour="${anchor}"]`);
  if (!(element instanceof HTMLElement)) {
    return null;
  }
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    return null; // Hidden at this screen size (or not laid out yet).
  }
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

/** Where a step points now: its anchor, else its fallback (with a note), else nowhere. */
function locate(step: TourStep): { box: Box | null; note: string | null; anchor: string | null } {
  if (step.anchor !== undefined) {
    const box = visibleBox(step.anchor);
    if (box !== null) {
      return { box, note: null, anchor: step.anchor };
    }
  }
  if (step.fallback !== undefined) {
    const box = visibleBox(step.fallback.anchor);
    if (box !== null) {
      return { box, note: step.fallback.note, anchor: step.fallback.anchor };
    }
  }
  return { box: null, note: null, anchor: null };
}

const sameBox = (a: Box | null, b: Box | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    Math.round(a.top) === Math.round(b.top) &&
    Math.round(a.left) === Math.round(b.left) &&
    Math.round(a.width) === Math.round(b.width) &&
    Math.round(a.height) === Math.round(b.height));

/** Follows the step's target as the page lays out, scrolls and resizes. */
function useStepTarget(step: TourStep) {
  const [found, setFound] = useState(() => locate(step));

  useLayoutEffect(() => {
    const measure = (): void => {
      const next = locate(step);
      setFound((current) =>
        sameBox(current.box, next.box) && current.note === next.note ? current : next,
      );
    };
    measure();
    // Bring the target into view once per step (the header's links are always in view).
    const first = locate(step);
    if (first.anchor !== null && first.box !== null) {
      const outside = first.box.top < 80 || first.box.top + first.box.height > window.innerHeight;
      const element = document.querySelector(`[data-tour="${first.anchor}"]`);
      if (
        outside &&
        element instanceof HTMLElement &&
        typeof element.scrollIntoView === 'function'
      ) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        element.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    const timer = setInterval(measure, MEASURE_EVERY_MS);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step]);

  return found;
}

function cardPosition(box: Box | null): React.CSSProperties {
  // CSS, not measured pixels: right even before the first layout (or in a hidden pane).
  const cssWidth = `min(${String(CARD_WIDTH)}px, calc(100vw - ${String(GUTTER * 2)}px))`;
  const width = Math.max(240, Math.min(CARD_WIDTH, window.innerWidth - GUTTER * 2));
  if (box === null) {
    return { width: cssWidth };
  }
  const left = Math.min(
    Math.max(box.left + box.width / 2 - width / 2, GUTTER),
    window.innerWidth - GUTTER - width,
  );
  const below = window.innerHeight - (box.top + box.height);
  const gap = PADDING + 12;
  // Below the target when there is room, otherwise above it, otherwise beside a tall target,
  // and only as a last resort over its lower part.
  if (below > 280) {
    return { position: 'fixed', width: cssWidth, left, top: box.top + box.height + gap };
  }
  if (box.top > 280) {
    return { position: 'fixed', width: cssWidth, left, bottom: window.innerHeight - box.top + gap };
  }
  const top = Math.max(GUTTER, Math.min(box.top, window.innerHeight - GUTTER - 340));
  if (window.innerWidth - (box.left + box.width) > width + gap + GUTTER) {
    return { position: 'fixed', width: cssWidth, top, left: box.left + box.width + gap };
  }
  if (box.left > width + gap + GUTTER) {
    return { position: 'fixed', width: cssWidth, top, left: box.left - gap - width };
  }
  return { position: 'fixed', width: cssWidth, left, bottom: GUTTER };
}

function focusableIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button:not([disabled])')];
}

/** The tour itself, from the first step; `onFinish` says how it ended. */
export function TourOverlay({ onFinish }: { readonly onFinish: (outcome: TourOutcome) => void }) {
  const [index, setIndex] = useState(0);
  const step = TOUR_STEPS[index] ?? TOUR_STEPS[0];
  const last = index === TOUR_STEPS.length - 1;
  const { box, note } = useStepTarget(step);
  const card = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();

  // Focus moves into the tour and comes back where it was when the tour ends.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      previous?.focus();
    };
  }, []);
  useEffect(() => {
    primary.current?.focus();
  }, [index]);

  const next = useCallback(() => {
    if (last) {
      onFinish('done');
    } else {
      setIndex((current) => current + 1);
    }
  }, [last, onFinish]);
  const back = (): void => {
    setIndex((current) => Math.max(0, current - 1));
  };

  const onKeyDown = (event: globalThis.KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onFinish('skipped');
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      back();
    } else if (event.key === 'Tab' && card.current !== null) {
      const items = focusableIn(card.current);
      const first = items[0];
      const end = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        end?.focus();
      } else if (!event.shiftKey && document.activeElement === end) {
        event.preventDefault();
        first?.focus();
      }
    }
  };
  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className={`fixed inset-0 z-[95] ${box === null ? 'flex items-center justify-center bg-[#040a07]/70 px-4 backdrop-blur-sm' : ''}`}
    >
      {box !== null && (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight"
          className="pointer-events-none fixed rounded-[1.75rem] ring-2 ring-focus"
          style={{
            top: box.top - PADDING,
            left: box.left - PADDING,
            width: box.width + PADDING * 2,
            height: box.height + PADDING * 2,
            boxShadow: '0 0 0 200vmax rgba(4, 10, 7, 0.72)',
          }}
        />
      )}
      <div
        ref={card}
        style={cardPosition(box)}
        className="space-y-4 rounded-3xl border border-line bg-canvas-2 p-6 text-ink shadow-card"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs tracking-[0.25em] text-focus uppercase">
            {`Step ${String(index + 1)} of ${String(TOUR_STEPS.length)}`}
          </p>
          {!last && (
            <button
              type="button"
              className="text-xs text-muted underline underline-offset-4 hover:text-ink"
              onClick={() => {
                onFinish('skipped');
              }}
            >
              Skip tour
            </button>
          )}
        </div>
        <h2 id={titleId} className="font-display text-3xl leading-tight">
          {step.title}
        </h2>
        <div id={bodyId} className="space-y-2 text-sm leading-relaxed text-muted">
          <p>{step.body}</p>
          {note !== null && <p className="text-ink">{note}</p>}
        </div>
        <div aria-hidden="true" className="flex gap-1.5">
          {TOUR_STEPS.map((item, position) => (
            <span
              key={item.id}
              className={`h-1.5 rounded-full transition-all ${position === index ? 'w-6 bg-focus' : 'w-1.5 bg-line'}`}
            />
          ))}
        </div>
        <div className="flex items-center justify-end gap-2">
          {index > 0 && (
            <button type="button" className={buttonClass('ghost')} onClick={back}>
              Back
            </button>
          )}
          <button ref={primary} type="button" className={buttonClass('primary')} onClick={next}>
            {last ? 'Let’s begin' : index === 0 ? 'Show me around' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Decides whether a user is brand new; mounted only while the tour is unseen. */
function useIsNewUser(): { deciding: boolean; isNew: boolean } {
  const insights = useYearInsights();
  return {
    // A failed read decides "not new": the tour stays closed and the rituals go on.
    deciding: insights.isPending,
    isNew:
      insights.isSuccess &&
      insights.data.totals.sessionCount === 0 &&
      insights.data.streak.longest === 0,
  };
}

function AutoStart({ onDecided }: { readonly onDecided: (isNew: boolean | null) => void }) {
  const { deciding, isNew } = useIsNewUser();
  useEffect(() => {
    onDecided(deciding ? null : isNew);
  }, [deciding, isNew, onDecided]);
  return null;
}

/** Mounted once in the app shell (inside the rituals' provider). */
export function WelcomeTour() {
  const { enabled, setTourBlocking } = usePromptState();
  const { status, user } = useAuth();
  const userId = status === 'authenticated' && user !== null ? user.id : null;
  const seen = useTourSeen(userId);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [opened, setOpened] = useState(false);
  const [ready, setReady] = useState(false);
  // null while deciding; the answer for the user it was decided for.
  const [decision, setDecision] = useState<{ userId: string; isNew: boolean | null } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setReady(true);
    }, APPEAR_AFTER_MS);
    const open = (): void => {
      setOpened(true);
    };
    window.addEventListener(OPEN_TOUR, open);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(OPEN_TOUR, open);
    };
  }, []);

  const onDecided = useCallback(
    (isNew: boolean | null) => {
      if (userId !== null) {
        setDecision({ userId, isNew });
      }
    },
    [userId],
  );

  const watching = enabled && userId !== null && !seen;
  const isNew = decision !== null && decision.userId === userId ? decision.isNew : null;
  const autoDue = watching && isNew === true;
  const open = userId !== null && (opened || (autoDue && ready));
  // The rituals wait while the tour is open or still deciding whether to open.
  const blocking = open || (watching && isNew !== false);
  useEffect(() => {
    setTourBlocking(blocking);
  }, [blocking, setTourBlocking]);

  // The tour walks through the dashboard, where the focus panel lives.
  useEffect(() => {
    if (open && pathname !== '/dashboard') {
      void navigate({ to: '/dashboard' });
    }
  }, [open, pathname, navigate]);

  return (
    <>
      {watching && <AutoStart onDecided={onDecided} />}
      {open && pathname === '/dashboard' && (
        <TourOverlay
          onFinish={(outcome) => {
            rememberTour(userId, outcome);
            setOpened(false);
          }}
        />
      )}
    </>
  );
}
