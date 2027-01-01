// The browser features Deep Focus leans on (DF1, DF5). Each one is optional: a browser
// without it (or a test environment) simply goes without, and nothing throws.

/** Whether this browser can show a page in full screen at all (iPhone Safari cannot). */
export function fullscreenSupported(): boolean {
  return (
    typeof document !== 'undefined' && 'fullscreenEnabled' in document && document.fullscreenEnabled
  );
}

export function isFullscreen(): boolean {
  return (
    typeof document !== 'undefined' &&
    'fullscreenElement' in document &&
    document.fullscreenElement !== null
  );
}

/**
 * Whether this tab is holding the user to full screen. It becomes true only once full
 * screen was actually granted, so leaving it afterwards counts as "away". A browser or a
 * policy that refuses full screen (or a reload, which drops it) must not make the user
 * look absent: that would break every such session within seconds of starting.
 */
let fullscreenKept = false;

/** Must run inside the click (or key press) that asked for it; browsers refuse otherwise. */
export function enterFullscreen(): void {
  if (!fullscreenSupported()) {
    return;
  }
  if (isFullscreen()) {
    fullscreenKept = true;
    return;
  }
  document.documentElement.requestFullscreen().then(
    () => {
      fullscreenKept = true;
    },
    () => {
      // Refused (no user gesture, or a browser policy): go on without full screen.
      fullscreenKept = false;
    },
  );
}

export function exitFullscreen(): void {
  fullscreenKept = false;
  if (isFullscreen()) {
    document.exitFullscreen().catch(() => {
      // Already left.
    });
  }
}

/**
 * "Is the user here?": the tab is visible, the window focused, and full screen kept when
 * it was granted.
 */
export function userIsPresent(): boolean {
  if (typeof document === 'undefined') {
    return true;
  }
  const visible = document.visibilityState === 'visible';
  const focused = document.hasFocus();
  return visible && focused && (!fullscreenKept || isFullscreen());
}

/** Test seam: forgets whether full screen was granted, as a reload would. */
export function resetFullscreenKept(): void {
  fullscreenKept = false;
}

// ---- Which tab watches the session -----------------------------------------------------
// Only the tab that started (or took over) a Deep Focus session watches it. Another tab of
// the app, which is hidden by definition, would otherwise break the session at once.

const OWNER_KEY = 'ff-deep-focus-owner';

export function claimDeepFocus(sessionId: string): void {
  try {
    window.sessionStorage.setItem(OWNER_KEY, sessionId);
  } catch {
    // Without storage this tab cannot remember; the layer offers "Continue here" again.
  }
  rememberMode(sessionId);
}

// ---- Where the user works --------------------------------------------------------------
// Asked before a Deep Focus session starts (DF7). `strict`: only in Focus Flow, so leaving
// starts the warning and can end the session (DF2). `flexible`: here and in other tabs or
// apps (a course video, the docs), so leaving is never watched. Kept in this browser: the
// choice belongs to the session, shared by its tabs, and survives a reload.

export type DeepFocusMode = 'strict' | 'flexible';

const MODE_KEY = 'ff-deep-focus-mode';
const LAST_MODE_KEY = 'ff-deep-focus-last-mode';
let nextMode: DeepFocusMode = 'strict';

const isMode = (value: unknown): value is DeepFocusMode =>
  value === 'strict' || value === 'flexible';

/** Set by the start form just before the session is started; claimed with it. */
export function chooseDeepFocusMode(mode: DeepFocusMode): void {
  nextMode = mode;
  try {
    window.localStorage.setItem(LAST_MODE_KEY, mode);
  } catch {
    // Only means the form will not preselect it next time.
  }
}

/** The choice made for the previous session on this device, to preselect; null if none. */
export function lastDeepFocusMode(): DeepFocusMode | null {
  try {
    const stored = window.localStorage.getItem(LAST_MODE_KEY);
    return isMode(stored) ? stored : null;
  } catch {
    return null;
  }
}

function readMode(): { sessionId: string; mode: DeepFocusMode } | null {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(MODE_KEY) ?? 'null');
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'sessionId' in parsed &&
      'mode' in parsed &&
      typeof parsed.sessionId === 'string' &&
      isMode(parsed.mode)
    ) {
      return { sessionId: parsed.sessionId, mode: parsed.mode };
    }
  } catch {
    // Unreadable: treated as not chosen.
  }
  return null;
}

/** A session keeps the mode it started with; taking it over in another tab keeps it too. */
function rememberMode(sessionId: string): void {
  if (readMode()?.sessionId === sessionId) {
    return;
  }
  try {
    window.localStorage.setItem(MODE_KEY, JSON.stringify({ sessionId, mode: nextMode }));
  } catch {
    // Without storage the session is watched strictly, as before DF7.
  }
}

/** How this session is watched; `strict` when nothing was recorded (the original rule). */
export function deepFocusModeOf(sessionId: string): DeepFocusMode {
  const stored = readMode();
  return stored?.sessionId === sessionId ? stored.mode : 'strict';
}

export function ownsDeepFocus(sessionId: string): boolean {
  try {
    return window.sessionStorage.getItem(OWNER_KEY) === sessionId;
  } catch {
    return false;
  }
}

// ---- Keep the screen awake -------------------------------------------------------------

type WakeLockLike = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & {
  wakeLock: { request: (type: 'screen') => Promise<WakeLockLike> };
};

/** Asks for a screen wake lock; returns how to let it go. Lost on its own when hidden. */
export function keepScreenAwake(): () => void {
  if (!('wakeLock' in navigator)) {
    return () => undefined;
  }
  const wakeLock = (navigator as WakeLockNavigator).wakeLock;
  let lock: WakeLockLike | null = null;
  let released = false;
  const request = (): void => {
    wakeLock
      .request('screen')
      .then((granted) => {
        if (released) {
          void granted.release();
        } else {
          lock = granted;
        }
      })
      .catch(() => {
        // Not allowed (battery saver, a hidden tab): the session goes on without it.
      });
  };
  // The browser drops the lock whenever the tab is hidden; ask again when it is back.
  const onVisible = (): void => {
    if (document.visibilityState === 'visible') {
      request();
    }
  };
  request();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    released = true;
    document.removeEventListener('visibilitychange', onVisible);
    void lock?.release();
  };
}
