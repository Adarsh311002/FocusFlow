import { useState } from 'react';

import { useFocusSessionInsights } from '../review/review-queries';
import { lastNDays, readBrowserTimeZone, resolveTimeZone } from '../review/review-range';

/** The longest range insights accept (V4); the streak inside covers all history. */
const YEAR_DAYS = 366;

/**
 * A year of insights, shared by the welcome tour (is this user new?) and the Getting started
 * checklist (what have they done?). Insights rather than the session history, so the
 * dashboard's history-based notices keep their own reads (W2).
 */
export function useYearInsights() {
  const [range] = useState(() =>
    lastNDays(YEAR_DAYS, Date.now(), resolveTimeZone(readBrowserTimeZone()).timeZone),
  );
  return useFocusSessionInsights(range);
}
