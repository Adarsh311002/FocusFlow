import { describe, expect, it } from 'vitest';

import { pageTitleOf, titleFor } from './document-title';

describe('page titles', () => {
  it('names each page, rooms included, and the landing page by what it offers', () => {
    expect(pageTitleOf('/dashboard')).toBe('Dashboard');
    expect(pageTitleOf('/rooms/abc')).toBe('Rooms');
    expect(pageTitleOf('/deep-focus')).toBe('Deep Focus');
    expect(pageTitleOf('/')).toBeNull();
    expect(pageTitleOf('/nope')).toBe('Page not found');
    expect(titleFor('/review', null)).toBe('Review · Focus Flow');
    expect(titleFor('/', null)).toBe('Focus Flow: a quiet place to do your best work');
  });

  it('carries the countdown, or Paused, while a session is going', () => {
    expect(titleFor('/review', '24:10')).toBe('24:10 · Focus Flow');
    expect(titleFor('/forest', 'Paused')).toBe('Paused · Focus Flow');
  });
});
