import type { ErrorComponentProps } from '@tanstack/react-router';

// What the app shows when a screen crashes while drawing (a bug, or data it did not expect):
// instead of a blank page, a plain way to try again or start over. Deliberately independent
// of the app shell and its providers, which may be what failed.

const BUTTON =
  'inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-medium transition';

export function ErrorPage({ error, reset }: ErrorComponentProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 bg-canvas px-6 py-16 text-ink">
      <p className="text-xs tracking-[0.18em] text-muted uppercase">( Something broke )</p>
      <h1 className="font-display text-5xl md:text-6xl">
        That did not <em className="text-focus">go as planned.</em>
      </h1>
      <p className="text-muted">
        This screen hit a problem. Your sessions and tasks are safe on the server. Try again, or
        reload the page; if it keeps happening, tell us what you were doing.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={`${BUTTON} bg-focus text-focus-ink hover:brightness-110`}
          onClick={reset}
        >
          Try again
        </button>
        <button
          type="button"
          className={`${BUTTON} border border-line bg-surface text-ink hover:bg-surface-strong`}
          onClick={() => {
            window.location.reload();
          }}
        >
          Reload the page
        </button>
        <a
          href="/dashboard"
          className={`${BUTTON} border border-line bg-surface text-ink hover:bg-surface-strong`}
        >
          Go to the dashboard
        </a>
      </div>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer">Technical details</summary>
        <pre className="mt-2 whitespace-pre-wrap">
          {error instanceof Error ? error.message : String(error)}
        </pre>
      </details>
    </main>
  );
}
