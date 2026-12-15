# Overnight review, 8 December 2026

You asked me to go over the whole app, test everything (UI and functionality), fix and improve
what I found, and then say what would make Focus Flow a better place to be. This is that
report. The fixes were committed on 15 December; the commit list at the end is the plan they followed.

## The short version

- I found and fixed **10 real bugs** (2 of them serious) and made **9 smaller improvements**.
- The most important finding: **a page load could fail with HTTP 500 errors** because the
  database connection pool ran dry. It is fixed, and the pool is now configurable.
- **Deep Focus had three bugs of its own** from last night's build. All fixed.
- The room "join focus" form **told people their task was private while sharing it** by default.
  Fixed, and the form now says what is true.
- New users now get a **welcome tour and a "Getting started" checklist** (the work from before
  you left), plus a real **404 page**, an **error screen** instead of a blank page, **page
  titles**, a **favicon**, and a **landing page that shows the whole product**.
- Every automated check passes (see "Test results"), and I added **2 end-to-end specs** that
  cover what had no end-to-end coverage before: sign-up through the tour, a real one-minute
  session, check-in and Review, and Deep Focus in real full screen.

## How I tested

1. Created two throwaway accounts (`qa-night-1`, `qa-night-2`, on the example.test domain) and
   walked **every page** in the browser pane: landing, dashboard, Review, Rooms, a room,
   Deep Focus, Goals, Forest, Buddies, Settings, System status, an unknown address.
2. Ran **real flows**: the tour, today's intention, a one-minute focus session with a parked
   thought, check-in with depth, a Deep Focus session (including breaking it by staying away),
   joining a room by code, live chat, the shared timer, joining a focus run, and a host reset.
   The second account acted as host through a small Socket.IO client, so the two sides were
   real.
3. Probed the **API directly**: bad inputs on tasks and focus sessions, unauthenticated access to
   every route family, wrong-password answers, a duplicate sign-up, an oversized body, CORS from
   a foreign origin, cookie flags.
4. Checked every page at **phone width (375 px)** for sideways scrolling and tap-target size,
   and **both themes** with an automated colour-contrast scan.
5. Ran the whole **unit, integration and end-to-end** suites, read the API's own error log
   during the end-to-end run, and fixed what it showed.

## Bugs found and fixed

Severity: **High** loses work or breaks a page, **Medium** wrong behaviour or a wrong promise,
**Low** polish.

| # | Severity | What was wrong | What I did |
| --- | --- | --- | --- |
| 1 | High | **Database pool ran dry under a normal page load**: the API log showed `timeout exceeded when trying to connect`, which surfaced as HTTP 500 and 503 on insights, the forest, the session check and more. The pool held 10 connections with a 2-second wait, and each insights request used four connections at once. | Insights now reads one query at a time. The pool is now 20 connections with a 5-second wait, set by `DATABASE_POOL_MAX` and `DATABASE_CONNECT_TIMEOUT_MS` (documented in `apps/api/.env.example`). |
| 2 | High | **Starting Deep Focus landed on "Continue here"** instead of the session, because the start form claimed ownership in a callback that TanStack Query drops once the form unmounts. | The start hook claims it itself. Regression test added. |
| 3 | Medium | **Deep Focus lost its sound and full screen the moment the session screen appeared** in development: React's double mount ran the screen's cleanup. A real remount would do the same. | The cleanup now only runs if no screen is back a moment later. Regression test added, and I checked it fails on the old code. |
| 4 | Medium | **The "settle in" breathing screen was trapped inside the start card** on the Deep Focus page (a blurred parent traps fixed children), so it did not cover the window. | Rendered through a portal; Esc now cancels it. |
| 5 | Medium | **Room join form: the shown task was not the task sent.** The form preselected your current task, but sent no task unless you touched the dropdown, and hid the sharing box. Choosing "No task" afterwards sent an empty id. | The panel owns one "effective choice"; what the dropdown shows is what is sent. Three tests added. |
| 6 | Medium | **False privacy promise**: the same form said "Only you see your task" above a box ticked by default that says "Show what I am working on to the room" (RI1). | The note now reads "The room will see this task. Untick the box below to keep it to yourself." when shared. |
| 7 | Medium | **Review stretched the whole page to 689 px on a phone** because a grid column grew to fit the heatmap instead of letting it scroll. | One class (`min-w-0`). |
| 8 | Medium | **Light theme failed the contrast standard** (accent text at 2.7:1, muted text at 4.3:1; the standard asks for 4.5:1). | Darker light-theme accent and muted colours. Every page now passes in both themes. |
| 9 | Low | The welcome card took its width from a measured pixel value and could collapse or go negative before first layout. | Pure CSS width. |
| 10 | Low | An integration test could fail the whole run after all tests passed (a Redis connection hard-closed while a publish was in flight). | Graceful `quit()` in that test's teardown. |

## Improvements I made

- **404 page** with a way back (it was a bare "Not Found").
- **Error screen**: a screen that crashes now shows "That did not go as planned" with Try again,
  Reload and Go to the dashboard, instead of a blank page. There was no error boundary at all.
- **Page titles** per page, so tabs can be told apart and screen readers announce a change. A
  running solo session also shows its **countdown in the tab title** ("24:10 · Focus Flow") and
  "Paused" when paused.
- **Favicon, description, theme colour and share tags** (there was no favicon, which logged a
  failed request on every page).
- **Skip to content** link and a proper main landmark.
- **Landing page "What is inside"**: nine cards covering intent, Deep Focus, rooms, goals,
  the forest, review, parked thoughts, buddies and the first-step helper, with a Features
  link in the navigation. The landing page used to mention none of the newer features.
- **Getting started** checklist: bigger links, and no blank gap on the dashboard when it is
  hidden.
- **End-to-end tests**: the sign-up helper now skips the tour, the privacy tests untick the
  sharing box on purpose, and two new specs (`e2e/tests/solo.spec.ts`).
- The welcome tour and checklist from earlier today (decisions TR1 to TR5 in the decision log).

## Not fixed: decisions or follow-ups for you

1. **Sharing is on by default in rooms** (RI1, approved 2026-11-25). The note is honest now,
   but you may prefer it off by default, since a typo-level mistake shares a task title with a
   room. Your call.
2. **A flaky connection looks like a sign-out.** If the refresh request fails (not "rejected",
   just failed), the app shows the sign-in page. It happened in testing when the pane's network
   was suspended. Better: "Cannot reach Focus Flow, retry". Small, but it changes the auth
   states, so I left it.
3. **Typing the same intention twice creates two tasks with the same title** (seen in the
   room task list). Offering "recent intentions" or reusing an open task with that title would
   fix it.
4. **Deep Focus is only watched by the tab that started it.** If that tab is closed, other tabs
   show "Continue here"; until someone clicks, nothing watches the session, so it runs
   unprotected (and ends normally). That is the design as approved; worth deciding if you want
   a stricter rule.
5. **Full screen refused by the browser** (some browsers, embedded views) makes every Deep Focus
   session break after about 11 seconds, because leaving full screen counts as leaving. The
   warning has a "Back to full screen" button, but a browser that never allows it cannot use
   the feature. Consider a "no full screen" mode that watches only tab visibility.
6. **The checklist counts a skipped tour as done.** A skip is not a tour.
7. **No security headers on API answers**, no password reset, no email verification, no change
   password/email, no account deletion or data export, no "sign out other devices". These are
   the paused Phase 9 list plus account basics; see the ideas below.
8. **The end-to-end suite is slow** (about 43 minutes, 27 tests, 5 browsers at a time on one
   laptop) and sensitive to a busy machine; the earlier 500s there were the pool problem.
   Running it in CI on a bigger runner will help.

## Test results

Run on the final code, after every fix:

| Check | Result |
| --- | --- |
| `pnpm verify` (typecheck, lint, format, no-JS check, unit tests, build) | passes: contracts 145, API 513, web 624 tests; build OK |
| `pnpm test:int` (integration, real PostgreSQL and Redis in containers) | passes: 929 tests in 53 files, clean exit |
| `pnpm test:e2e` (27 end-to-end tests in real Chrome, five browsers at a time) | passes: 27 of 27 in 31.5 minutes |

Before the fixes the same runs showed: 7 failing end-to-end tests (the privacy wording and default,
the pool errors, and two new specs that found real bugs) and an integration run that exited with
an error although every test passed. Unit tests grew from 512 to 513 (API) and from 608 to 624
(web, including the tour and checklist), plus 2 new end-to-end specs.

Checked by hand in the browser pane but **not** by an automated test: the look of the landing
page's new section (laid out as three columns of nine equal cards, no sideways scroll), the
phone layout of every page, the light and dark theme contrast scan, and the first-run tour on
a phone.

Not tested: real **sounds** (nobody listened; the code is covered by tests but a speaker is
the only real check), a **real phone**, Safari and Firefox (everything ran in Chrome), and
anything involving email, since none is sent yet.

## Commit plan

Per your workflow, small coherent commits, each passing its checks:

1. `fix(api): stop insights exhausting the database pool` (insights sequential, pool settings,
   env example, the integration-test teardown).
2. `fix(web): Deep Focus ownership, breathing screen and sound survive` (items 2, 3, 4, tests).
3. `fix(web): the room join form sends the task it shows and says who sees it` (items 5, 6,
   fake room API, tests).
4. `feat(web): welcome tour and getting started` (TR1 to TR5, from earlier today).
5. `feat(web): 404 page, error screen, page titles, favicon, skip link`.
6. `feat(web): a "What is inside" section on the landing page`.
7. `fix(web): phone layout of Review, light-theme contrast, tap targets`.
8. `test(e2e): solo and Deep Focus specs, tour-aware sign-up`.
9. `docs: record TR1 to TR5 and the overnight review`.

## Ideas that would make Focus Flow better

Grouped by what they buy. "Size" is a rough guess: S is under a day, M a few days, L a week or more.
Each one is a proposal, not a decision; none is built.

### A. Needed before real users (trust and safety)

| Idea | Why | Size |
| --- | --- | --- |
| Password reset by email | There is no way back into an account today. | M |
| Email verification | `emailVerified` is stored but nothing sends or checks it. | M |
| Change password, change email, sign out other devices | Per-device sessions exist, but no screen lists or revokes them. | M |
| Delete my account and export my data | Needed for privacy law, and it builds trust. The deletion order is already designed (P1). | M |
| Google sign-in (Phase 1b) | Already planned and approved. | M |
| Security headers, error tracking, backups, CI | The paused Phase 9 list. API answers carry no `X-Content-Type-Options` etc. | L |
| Network blips must not look like a sign-out | A failed refresh because of a flaky connection lands on the sign-in page (seen in testing). Show "Cannot reach Focus Flow, retry" instead. | S |

### B. Making the first minutes easier (the brief you gave me)

| Idea | Why | Size |
| --- | --- | --- |
| Landing page that shows the whole product | Done tonight: a "What is inside" section. Next: real screenshots or a 20-second looping demo. | S |
| A Help page: glossary and FAQ | Terms like "run", "grace period", "intention", "deep focus" are explained only in passing. A `/help` page plus small "?" hints beside them. | S |
| Sample data for the empty state | A "show me with example data" toggle so Review and the forest are not empty for a new user. | M |
| First-session coach | After the tour, a gentle nudge to start a short 10-minute session, and a celebration when it ends. | S |
| Contextual hints that appear once | The tour covers navigation; one-time hints cover features (park a thought, the check-in, Deep Focus pause). | M |

### C. The focus loop itself

| Idea | Why | Size |
| --- | --- | --- |
| Tab title and favicon countdown | Done tonight (title). The favicon could show progress. | S |
| Browser and sound notification when a session ends | Right now a background tab says nothing at the end. Opt-in browser notifications and a soft chime. | S |
| Break timer after a solo session | Solo sessions have no break. A suggested 5-minute break with a stretch prompt closes the Pomodoro loop (kept off the database). | S |
| Reuse a task when you type the same intention | Typing the same intention twice creates two tasks with one title (seen in testing). Offer "recent intentions" instead. | S |
| Keyboard shortcuts and a command palette | Start, pause, new task, jump to a page. | M |
| Due dates, tags, recurring tasks, search | The task list is flat and only newest first. | M |
| Pick a task type that sets the length | "Writing = 50 min, email = 15 min": a saved default per task or goal. | S |
| Browser extension that blocks distracting sites during a session | The page can detect leaving but cannot stop it. An extension can. | L |
| Installable app (PWA), offline shell | One-tap start on phones, and the timer survives the tab being killed. | M |

### D. Together

| Idea | Why | Size |
| --- | --- | --- |
| A public room directory and "join a room that is focusing now" | Today you need a code. Body doubling works best when you can just join. | M |
| Reactions or a "cheer" at the end of a shared run | A warm close; chat stays temporary as decided. | S |
| Shared goals for a room | A room goal like "50 hours this month" with progress. | M |
| Calendar invites for planned room sessions | `.ics` links and Google Calendar buttons for the schedules that exist. | S |
| Accountability pairs with a daily check-in | Built on buddies. | M |

### E. Understanding yourself (Review, AI)

| Idea | Why | Size |
| --- | --- | --- |
| Weekly email or push digest | Brings people back to the week they just had. | M |
| Why do I abandon sessions? | Group stopped and expired sessions by hour, length and task to find patterns. | M |
| Smarter session length suggestion | Suggest the length you actually finish, per time of day. | S |
| Plan my day with AI | Turn the three weekly priorities and open tasks into a few time blocks. Uses the AI service that exists. | M |
| Streak freeze or "rest day" | A kind way to keep a streak through illness or a holiday. | S |

### F. Quality of life

| Idea | Why | Size |
| --- | --- | --- |
| Settings for week start, 12/24-hour clock and language | The weekly review assumes Monday; the app is English only. | M |
| Reduced-motion and high-contrast options inside the app | The forest already rests under the system setting; give a visible switch too. | S |
| More themes and sound packs | A natural premium feature when billing arrives. | M |
| Billing (Razorpay) with a free tier | Planned, not started. Free: core loop. Paid: more AI, history beyond a year, themes. | L |
