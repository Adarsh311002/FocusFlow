import { Link } from '@tanstack/react-router';

import { Reveal } from './landing-sections';

// "What is inside": the whole platform at a glance, for someone who has not signed up yet
// (the in-app welcome tour does the same job once they have).

const FEATURES = [
  {
    glyph: '1',
    title: 'Intent first',
    body: 'Name the one thing before the timer starts. When it ends, say whether you finished: that is how progress is recorded.',
  },
  {
    glyph: '2',
    title: 'Deep Focus',
    body: 'Full screen, one pause, and a 10-second warning if you wander off. Mix rain, waves and noise to stay in.',
  },
  {
    glyph: '3',
    title: 'Rooms',
    body: 'Focus side by side with a shared, host-led timer. Opt in to each run; being there is not the same as working.',
  },
  {
    glyph: '4',
    title: 'Goals and steps',
    body: 'Gather tasks under a goal, break them into steps and estimate in sessions. Watch the goal fill as you finish.',
  },
  {
    glyph: '5',
    title: 'Your forest',
    body: 'Every session you complete plants something, and milestones bring creatures to live there. It never dies.',
  },
  {
    glyph: '6',
    title: 'Review and rhythm',
    body: 'Streaks, your best and deepest hours, and a weekly look back before you choose the next three priorities.',
  },
  {
    glyph: '7',
    title: 'Park a thought',
    body: 'A stray idea? Park it in one line and keep going. It waits for you after the session, ready to become a task.',
  },
  {
    glyph: '8',
    title: 'Focus buddies',
    body: 'Share a code with someone. You see each other’s streak and when you are focusing, never tasks or notes.',
  },
  {
    glyph: '9',
    title: 'Help me start',
    body: 'Stuck on a big task? Ask for one small first step. An optional helper, and it only sees what you choose to send.',
  },
] as const;

export function Inside({ signedIn }: { readonly signedIn: boolean }) {
  return (
    <section
      id="inside"
      aria-labelledby="inside-heading"
      className="relative bg-[var(--l-paper-2)] px-6 py-28 text-[var(--l-text-dark)] md:px-12 md:py-40"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <p className="mb-6 text-xs tracking-[0.3em] text-[var(--l-muted-dark)] uppercase">
            ( What is inside )
          </p>
          <h2
            id="inside-heading"
            className="ff-serif max-w-3xl text-5xl leading-[1.02] md:text-7xl"
          >
            Everything you need to <em className="text-[var(--l-gold)]">do the work.</em>
          </h2>
          <p className="mt-6 max-w-xl text-[var(--l-muted-dark)]">
            One loop, kept simple: decide what to work on, focus on it, record how it went, and
            review your progress. Everything below serves that loop.
          </p>
        </Reveal>
        <ul className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <li key={feature.title}>
              <Reveal delay={(index % 3) * 0.08} className="h-full">
                <article className="h-full rounded-3xl border border-[var(--l-text-dark)]/15 bg-white/40 p-7">
                  <p
                    aria-hidden="true"
                    className="ff-serif text-4xl text-[var(--l-gold)] tabular-nums"
                  >
                    {feature.glyph}
                  </p>
                  <h3 className="ff-serif mt-4 text-3xl">{feature.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--l-muted-dark)]">
                    {feature.body}
                  </p>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
        <Reveal className="mt-14">
          <Link
            to={signedIn ? '/dashboard' : '/signup'}
            className="inline-flex items-center gap-3 rounded-full bg-[var(--l-ink)] px-8 py-3.5 text-[var(--l-paper)] transition hover:gap-5 hover:bg-[var(--l-text-dark)]"
          >
            {signedIn ? 'Open your dashboard' : 'Start free, take the tour'}
            <span aria-hidden="true">→</span>
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
