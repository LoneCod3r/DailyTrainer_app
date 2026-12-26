import { test, expect } from './fixtures/base';
import { PRACTICE_WITH_INSTRUCTIONS, START_HERE_FIRST_SLUG } from './fixtures/data';

// KUKO WAY handbook content (practice/program/start-here titles & body text)
// is now bilingual (see modules/kuko-way) — both bg and en fields come from
// the approved handbook docx. These tests run against the default locale and
// only assert generic properties (visible, non-empty) of the handbook body
// text, so they don't hardcode either language. The surrounding app chrome
// (page titles, buttons, badges) is expected in English here.

test.describe('Practices — Start Here', () => {
  test('@smoke loads, lists sections, opens one, and content is real', async ({ page }) => {
    await page.goto('/practices/start-here');
    await expect(page.getByRole('heading', { name: 'Start Here', exact: true })).toBeVisible();

    // Each chapter's title is its link (no separate "Read" label).
    const firstChapter = page.getByRole('main').locator('a[href^="/practices/start-here/"]').first();
    await expect(firstChapter).toBeVisible();
    await firstChapter.click();

    await expect(page).toHaveURL(/\/practices\/start-here\/[a-z-]+/);
    const paragraph = page.locator('article p').first();
    await expect(paragraph).toBeVisible();
    await expect(paragraph).not.toHaveText('');

    // Back link returns to the Start Here index.
    await page.getByRole('link', { name: /Start Here/ }).first().click();
    await expect(page).toHaveURL('/practices/start-here');
  });

  test('sequential section navigation works', async ({ page }) => {
    await page.goto(`/practices/start-here/${START_HERE_FIRST_SLUG}`);
    const next = page.getByRole('link', { name: /^Next\b/ });
    await expect(next).toBeVisible();
    const before = page.url();
    await next.click();
    await expect(page).not.toHaveURL(before);
    await expect(page.locator('article p').first()).toBeVisible();
  });

  test('closing CTA: the question itself links to the first practice', async ({ page }) => {
    await page.goto('/practices/start-here');
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: 'Ready to try the practice? Begin →', exact: true })).toHaveAttribute(
      'href',
      '/practices/body-scan-1',
    );
    // No separate "Body Scan #1" button any more — the question is the only way in.
    await expect(main.getByRole('button', { name: 'Body Scan #1' })).toHaveCount(0);
    await expect(main.getByRole('link', { name: 'Body Scan #1' })).toHaveCount(0);
    await expect(main.locator('a[href="/practices/body-scan-1"]')).toHaveCount(1);
  });
});

test.describe('Practices — Feel Better Now', () => {
  test('lists practices and opens a detail page with real content', async ({ page }) => {
    await page.goto('/practices/feel-better-now');
    await expect(page.getByRole('heading', { name: 'Feel Better Now' })).toBeVisible();

    const cards = page.getByRole('main').getByRole('link');
    await expect(cards.first()).toBeVisible();
    await cards.first().click();

    await expect(page).toHaveURL(/\/practices\/[a-z0-9-]+/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test.describe('Practices — Reset Programs', () => {
  test('lists the 1 / 3 / 7 / 28 day Reset Programs', async ({ page }) => {
    await page.goto('/practices/programs');
    await expect(page.getByRole('heading', { name: 'Reset Programs', exact: true })).toBeVisible();
    for (const slug of ['1-day', '3-days', '7-days', '28-days']) {
      await expect(page.getByTestId(`program-tile-${slug}`)).toBeVisible();
    }
  });

  for (const locale of ['bg', 'en'] as const) {
    test(`the four programs are on the Programs page only, not on the Practice hub (${locale})`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
      const slugs = ['1-day', '3-days', '7-days', '28-days'];

      await page.goto('/practices');
      const main = page.getByRole('main');
      // The rest of the hub is there: both entry tiles and the About section.
      await expect(main.locator('a[href="/practices/start-here"]')).toBeVisible();
      await expect(main.locator('a[href="/practices/feel-better-now"]')).toBeVisible();
      await expect(main.getByTestId('practices-about')).toBeVisible();
      await expect(main.locator('[data-testid^="program-tile-"]')).toHaveCount(0);
      await expect(main.locator('a[href^="/practices/programs"]')).toHaveCount(0);
      await expect(main.getByRole('heading', { name: locale === 'bg' ? 'Програми за рестарт' : 'Reset Programs' })).toHaveCount(0);

      await page.goto('/practices/programs');
      await expect(main.locator('[data-testid^="program-tile-"]')).toHaveCount(slugs.length);
      for (const slug of slugs) {
        const tile = page.getByTestId(`program-tile-${slug}`);
        await expect(tile).toBeVisible();
        await expect(tile).toHaveAttribute('href', `/practices/programs/${slug}`);
        await expect(tile.locator('img')).toHaveAttribute('src', new RegExp(`reset-${slug}${locale === 'en' ? '-en' : ''}\\.png`));
      }
    });
  }

  test('the retired 14-day program redirects to the programs overview', async ({ page }) => {
    await page.goto('/practices/programs/14-days');
    await expect(page).toHaveURL('/practices/programs');
  });

  test('existing 7/28-day URLs still resolve, now to the Reset Programs', async ({ page }) => {
    for (const [slug, title] of [
      ['7-days', '7 Day Reset'],
      ['28-days', '28 Day Reset'],
    ]) {
      await page.goto(`/practices/programs/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    }
  });
});

test.describe('Practices — Library', () => {
  test('loads, shows browsable content, and opens a result', async ({ page }) => {
    await page.goto('/practices/library');
    await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible();
    await expect(page.getByPlaceholder('Search the library…')).toBeVisible();
    for (const label of ['All', 'Practical guides', 'Practices']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
    // Programs have their own page: no tab here.
    await expect(page.getByRole('main').getByRole('button', { name: 'Programs', exact: true })).toHaveCount(0);

    const result = page.getByRole('main').getByRole('link').first();
    await expect(result).toBeVisible();
    await result.click();
    await expect(page).not.toHaveURL('/practices/library');
  });

  test('search with no matches shows an empty state instead of crashing', async ({ page }) => {
    await page.goto('/practices/library');
    await page.getByPlaceholder('Search the library…').fill('zzzznonexistentquery');
    await expect(page.getByText('Nothing matches your search')).toBeVisible();
    // App shell is still intact — no crash.
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  });
});

test.describe('Practices — Free Videos', () => {
  test('lists videos with thumbnails and working watch-on-YouTube links, no inline player', async ({ page }) => {
    await page.goto('/practices/free-videos');
    await expect(page.getByRole('heading', { name: 'Free Videos' })).toBeVisible();

    // No inline YouTube player — videos link out to YouTube instead.
    await expect(page.locator('iframe[src*="youtube.com/embed/"]')).toHaveCount(0);

    const expectedIds = [
      '3FtN_xW-qDg',
      'CoAToeX8z8c',
      'VDyDyBqiHF4',
      'o5tppe_Le1Q',
      'D06Q-BJGzLc',
      'NOSfRx606Nw',
      'nLJyEGIcNNs',
      'b7d2vLduuZc',
      'O6glEQHMW-w',
      '6YSUbMJENTY',
    ];
    for (const id of expectedIds) {
      await expect(page.locator(`img[src*="img.youtube.com/vi/${id}/"]`)).toHaveCount(1);
      await expect(page.locator(`a[href*="watch?v=${id}"][target="_blank"]`)).toHaveCount(2);
    }

    // Cards render in the configured order.
    const thumbs = page.locator('main img[src*="img.youtube.com/vi/"]');
    const srcs = await thumbs.evaluateAll((imgs) => imgs.map((img) => img.getAttribute('src') ?? ''));
    expect(srcs.map((src) => src.split('/vi/')[1].split('/')[0])).toEqual(expectedIds);
  });

  const FASCIA_TITLES = {
    bg: 'Тайната на фасцията, която ще преобрази тялото ти завинаги (99% не я знаят)',
    en: "The Secret of Fascia That Will Transform Your Body Forever (99% Don't Know It)",
  } as const;

  for (const locale of ['bg', 'en'] as const) {
    test(`shows the video title in the selected language (${locale})`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
      await page.goto('/practices/free-videos');

      const other = locale === 'bg' ? 'en' : 'bg';
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { name: FASCIA_TITLES[locale], exact: true })).toBeVisible();
      await expect(main.getByText(FASCIA_TITLES[other], { exact: true })).toHaveCount(0);
      await expect(main.locator('img[src*="img.youtube.com/vi/6YSUbMJENTY/"]')).toHaveAttribute('alt', FASCIA_TITLES[locale]);
    });
  }

  test('is reachable from the Practices submenu', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('button', { name: 'Practice: Show' }).click();
    await nav.getByRole('link', { name: 'Free Videos' }).click();
    await expect(page).toHaveURL('/practices/free-videos');
  });
});

test.describe('Topbar search', () => {
  test('searching from the topbar opens the Library filtered to that query', async ({ page }) => {
    await page.goto('/');

    const topbarSearch = page.getByPlaceholder('Search practices, articles…');
    await expect(topbarSearch).toBeVisible();
    await topbarSearch.fill('Pullover');
    await topbarSearch.press('Enter');

    await expect(page).toHaveURL('/practices/library?q=Pullover');
    await expect(page.getByPlaceholder('Search the library…')).toHaveValue('Pullover');

    await expect(page.getByRole('heading', { name: 'Practices', exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByText('Pullover', { exact: true })).toBeVisible();
  });
});

test.describe('Practice session (signed out — this device only)', () => {
  test('begin → practice mode → finish records the practice on this device', async ({ page }) => {
    await page.goto(`/practices/${PRACTICE_WITH_INSTRUCTIONS}`);

    await expect(page.getByTestId('practice-begin')).toHaveText('Begin'); // the label alone, no icon
    await page.getByTestId('practice-begin').click();
    // Signed-out visitors skip the check-ins (account-only) and go straight in.
    const mode = page.getByTestId('practice-mode');
    await expect(mode).toBeVisible();
    await expect(mode.getByRole('timer')).toBeVisible();
    await expect(mode.getByText(/^Step 1 of \d+/)).toBeVisible();

    await mode.getByRole('button', { name: 'Finish', exact: true }).first().click();
    const done = page.getByTestId('practice-complete');
    await expect(done.getByRole('heading', { name: 'Practice complete.' })).toBeVisible();
    await expect(done.getByText('You showed up for yourself.')).toBeVisible();
    await expect(done.getByRole('link', { name: 'Create a free account →' })).toBeVisible();

    // Kept on this device only — no check-ins or notes are stored locally.
    const stored = await page.evaluate((slug) => localStorage.getItem(`ptd:completed:${slug}`), PRACTICE_WITH_INSTRUCTIONS);
    expect(stored).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('leaving practice mode records nothing', async ({ page }) => {
    await page.goto(`/practices/${PRACTICE_WITH_INSTRUCTIONS}`);
    await page.getByTestId('practice-begin').click();
    await page.getByTestId('practice-mode').getByRole('button', { name: 'Leave practice' }).click();
    await expect(page.getByTestId('practice-begin')).toBeVisible();
    const stored = await page.evaluate((slug) => localStorage.getItem(`ptd:completed:${slug}`), PRACTICE_WITH_INSTRUCTIONS);
    expect(stored).toBeNull();
  });

  test("Journey's progress reflects real completions, not fixed demo numbers", async ({ page }) => {
    const streakStat = page.getByTestId('streak-stat');
    const completedStat = page.getByTestId('practices-completed-stat');

    // Home's progress section is signed-in only; visitors' device numbers
    // live on /journey.
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Your progress' })).toHaveCount(0);
    await expect(streakStat).toHaveCount(0);

    // A fresh browser context has completed nothing yet.
    await page.goto('/journey');
    await expect(streakStat.locator('p').first()).toHaveText('0');
    await expect(completedStat.locator('p').first()).toHaveText('0');

    await page.goto(`/practices/${PRACTICE_WITH_INSTRUCTIONS}`);
    await page.getByTestId('practice-begin').click();
    await page.getByTestId('practice-mode').getByRole('button', { name: 'Finish', exact: true }).first().click();
    await expect(page.getByTestId('practice-complete')).toBeVisible();

    await page.goto('/journey');
    await expect(streakStat.locator('p').first()).toHaveText('1');
    await expect(completedStat.locator('p').first()).toHaveText('1');
  });
});
