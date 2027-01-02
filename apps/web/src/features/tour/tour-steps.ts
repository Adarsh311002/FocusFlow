// The welcome tour's stops (TR2). Each points at an element marked `data-tour="<anchor>"`;
// a stop without an anchor (or whose anchor is hidden at this screen size) is shown in the
// middle of the screen, or at its fallback anchor with the fallback note.

export type TourStep = {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  /** `data-tour` value of the element to spotlight; none = centred. */
  readonly anchor?: string;
  /** Where to point when the anchor is hidden (narrow screens hide some links). */
  readonly fallback?: { readonly anchor: string; readonly note: string };
};

const IN_MENU = 'On a smaller screen it is in your account menu, here.';

export const TOUR_STEPS: readonly [TourStep, ...TourStep[]] = [
  {
    id: 'welcome',
    title: 'Welcome to Focus Flow',
    body: 'Everything here follows one simple loop: decide what to work on, focus on it, record how it went, and review your progress. This short tour shows where each part lives. It takes about a minute.',
  },
  {
    id: 'focus',
    anchor: 'focus',
    title: 'Decide, then focus',
    body: 'This is where every session starts. Name the one thing you will finish, pick a length, and press Start focus. When the timer ends, tell us whether you finished: that is how your progress gets recorded.',
  },
  {
    id: 'deep-focus',
    anchor: 'nav-deep-focus',
    fallback: { anchor: 'account', note: IN_MENU },
    title: 'Deep Focus',
    body: 'For work that needs all of you: your intention, the timer, calming sounds and one pause. Choose "Only here" for full screen (away for more than 10 seconds and the session resets), or "Here and other tabs" to study from a video or the docs.',
  },
  {
    id: 'rooms',
    anchor: 'nav-rooms',
    title: 'Focus with others',
    body: 'Rooms are shared spaces with one timer for everyone. Create one for your team or friends, or join with a code, and focus side by side.',
  },
  {
    id: 'review',
    anchor: 'nav-review',
    title: 'Review your progress',
    body: 'See every session, your streak, your deepest hours and how this week compares with the last. Come back here to learn what works for you.',
  },
  {
    id: 'goals',
    anchor: 'nav-goals',
    fallback: { anchor: 'account', note: IN_MENU },
    title: 'Goals',
    body: 'Bigger outcomes sit above your tasks. Attach tasks to a goal, break them into steps, and watch the goal fill up as you finish them.',
  },
  {
    id: 'forest',
    anchor: 'nav-forest',
    fallback: { anchor: 'account', note: IN_MENU },
    title: 'Your forest',
    body: 'Every session you complete plants something, and milestones bring creatures to live in it. It never dies; a quiet week only lets it rest.',
  },
  {
    id: 'account',
    anchor: 'account',
    title: 'Your account',
    body: 'Set your daily focus goal, find focus buddies, change your settings and theme, or take this tour again whenever you like.',
  },
  {
    id: 'finish',
    title: 'You are ready',
    body: 'Start small: one thing, 25 minutes. The checklist on your dashboard will guide your first steps.',
  },
];
