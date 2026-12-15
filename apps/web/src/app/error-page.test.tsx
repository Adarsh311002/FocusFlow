import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ErrorPage } from './error-page';

// The screen shown when a page crashes while drawing: a way forward instead of a blank page.

describe('the error page', () => {
  it('offers to try again, reload or leave, and keeps the details out of the way', () => {
    const reset = vi.fn();
    render(<ErrorPage error={new Error('boom: bad data')} reset={reset} />);

    expect(screen.getByRole('heading', { name: /did not go as planned/u })).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Go to the dashboard' }).getAttribute('href')).toBe(
      '/dashboard',
    );
    expect(screen.getByRole('button', { name: 'Reload the page' })).not.toBeNull();
    // The technical text is in a collapsed disclosure, not the headline.
    expect(screen.getByText('boom: bad data')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
