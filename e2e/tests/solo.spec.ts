import { expect, test } from '@playwright/test';

import { closeAll, emailOf, expectNoErrors, PASSWORD, signUp } from '../support/people';

// The solo loop in a real browser (decide → focus → record → review), for a brand-new user,
// and Deep Focus with the browser's real full screen. Real waits are kept to the 60 s minimum
// session; page loads get the headroom the config adds (PAGE_LOAD_HEADROOM_MS).

test('new user: the tour, a day intention, a one-minute session, the check-in and Review', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const name = `Newbie${Math.random().toString(36).slice(2, 8)}`;
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto('/signup');
    await page.getByLabel('Display name').fill(name);
    await page.getByLabel('Email').fill(emailOf(name));
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // The welcome tour comes first and walks every stop, then hands over to the day prompt.
    const tour = page.getByRole('dialog', { name: 'Welcome to Focus Flow' });
    await expect(tour).toBeVisible();
    await tour.getByRole('button', { name: 'Show me around' }).click();
    for (const title of [
      'Decide, then focus',
      'Deep Focus',
      'Focus with others',
      'Review your progress',
      'Goals',
      'Your forest',
      'Your account',
    ]) {
      await expect(page.getByRole('dialog', { name: title })).toBeVisible();
      await page.getByRole('button', { name: 'Next' }).click();
    }
    await expect(page.getByRole('dialog', { name: 'You are ready' })).toBeVisible();
    await page.getByRole('button', { name: 'Let’s begin' }).click();

    const ritual = page.getByRole('dialog', { name: /What would make today/u });
    await expect(ritual).toBeVisible();
    await ritual.getByLabel('Today’s one thing').fill('Draft the quarterly summary');
    await ritual.getByRole('button', { name: 'Begin my day' }).click();
    await expect(ritual).toBeHidden({ timeout: 30_000 });

    // The intention is the current task; the checklist shows the tour as done.
    await expect(
      page.getByText('Draft the quarterly summary').filter({ visible: true }).first(),
    ).toBeVisible();
    const checklist = page.getByRole('region', { name: 'Find your way around' });
    await expect(checklist.getByText('1 of 6 done')).toBeVisible();

    // A one-minute session (the shortest there is) runs to its end.
    await page.getByLabel('Custom minutes').fill('1');
    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(page.getByText('Running').first()).toBeVisible();
    await expect(page.getByText(/Completed: 1 min of focus recorded/u)).toBeVisible({
      timeout: 100_000,
    });

    // Record how it went; the task is finished with it.
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(page.getByText(/You said: Done/u)).toBeVisible();
    await expect(checklist.getByText('3 of 6 done')).toBeVisible();

    // Review shows the session.
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Review', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: 'Review', exact: true })).toBeVisible();
    await expect(
      page.getByText('Draft the quarterly summary').filter({ visible: true }).first(),
    ).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test('Deep Focus: real full screen, a return in time counts a distraction, staying away breaks it', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const user = await signUp(browser, 'Deep');
  try {
    const { page } = user;
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Deep Focus', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: /One thing/u })).toBeVisible();

    await page.getByLabel('What will you finish in this session?').fill('Read the design doc');
    await page.getByLabel('Custom minutes').fill('2');
    // Two sounds at once, to hear they can be mixed.
    const sounds = page.getByRole('group', { name: 'Focus sounds' });
    await sounds.getByRole('button', { name: /^Rain/u }).click();
    await sounds.getByRole('button', { name: /^Brown noise/u }).click();
    await expect(sounds.getByRole('button', { name: /^Rain/u })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByText('Only here', { exact: true }).click();
    await page.getByRole('button', { name: 'Start Deep Focus' }).click();

    // The breath, then the session fills the screen: this tab watches it (no "Continue here").
    await page.getByRole('button', { name: 'Start now' }).click();
    const screen = page.getByRole('dialog', { name: 'Deep Focus' });
    await expect(screen).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue here' })).toHaveCount(0);
    await expect(screen.getByText('No distractions so far')).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Sounds (2 on)' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);

    // Leave full screen: the warning appears; coming back through its button counts one.
    await page.evaluate(() => document.exitFullscreen());
    const warning = page.getByRole('alertdialog', { name: 'You left Deep Focus' });
    await expect(warning).toBeVisible();
    await warning.getByRole('button', { name: 'Back to full screen' }).click();
    await expect(warning).toBeHidden();
    await expect(screen.getByText('1 distraction')).toBeVisible();

    // Leave again and stay away: after the warning the session resets, keeping what was done.
    await page.evaluate(() => document.exitFullscreen());
    await expect(warning).toBeVisible();
    await expect(page.getByText(/Focus broken: you were away from Deep Focus/u)).toBeVisible({
      timeout: 30_000,
    });
    await expect(screen).toBeHidden();
    expectNoErrors(user);
  } finally {
    await closeAll(user);
  }
});
