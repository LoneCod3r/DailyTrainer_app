import { existsSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/base';
import { AUTH_STORAGE_STATE } from './fixtures/data';
import { switchLanguage } from './fixtures/language-helpers';

// The client's title banners on Journey (progress card) and
// the Library (above its materials): one rendition per language, whole and
// not clickable. The hydration banners are prepared but shown nowhere.
const PROGRESS = 'journey-progress-banner';
const GUIDES = 'library-guides-banner';

async function setLocale(page: Page, locale: 'bg' | 'en', baseURL: string) {
  await page.context().addCookies([{ name: 'ptd_locale', value: locale, url: baseURL }]);
}

async function expectImage(page: Page, testId: string, file: string) {
  const banner = page.getByTestId(testId);
  await expect(banner).toHaveCount(1);
  await expect(banner).toHaveAttribute('src', new RegExp(`${encodeURIComponent(file)}&`));
  await banner.scrollIntoViewIfNeeded();
  await expect.poll(() => banner.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const box = (await banner.boundingBox())!;
  expect(Math.abs(box.width / box.height - 1747 / 900)).toBeLessThan(0.02);
  await expect(banner.locator('xpath=ancestor::a')).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  return box;
}

for (const locale of ['bg', 'en'] as const) {
  for (const width of [1280, 768, 375]) {
    test(`Journey: progress card joins banner, heading and live counters (${locale}, ${width}px)`, async ({ page, baseURL }) => {
      await setLocale(page, locale, baseURL!);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/journey');
      const box = await expectImage(page, PROGRESS, `/journey/progress-tracking-${locale}.webp`);
      const card = page.getByTestId('journey-progress-card');
      await expect(card.getByTestId(PROGRESS)).toHaveCount(1);
      const heading = card.getByRole('heading', { level: 1, name: locale === 'bg' ? 'Твоят път' : 'Your journey' });
      const text = (await heading.boundingBox())!;
      if (width >= 1024) expect(box.x + box.width).toBeLessThan(text.x);
      else expect(box.y + box.height).toBeLessThan(text.y);
      for (const stat of ['streak-stat', 'practices-completed-stat']) {
        await expect(page.getByTestId(stat)).toHaveCount(1);
        await expect(card.getByTestId(stat).locator('p').first()).toHaveText('0');
      }
      const main = page.getByRole('main');
      await expect(main.locator('a[href="/register"]')).toBeVisible();
      await expect(main.locator('a[href="/login?callbackUrl=/journey"]')).toBeVisible();
    });

    test(`Library: guides banner above the materials, hidden while searching, not on Learn (${locale}, ${width}px)`, async ({
      page,
      baseURL,
    }) => {
      await setLocale(page, locale, baseURL!);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/practices/library');
      const box = await expectImage(page, GUIDES, `/learn/guides-${locale}.webp`);
      const guides = (await page.getByTestId('library-guides').boundingBox())!;
      const search = page.getByRole('main').getByRole('searchbox');
      const field = (await search.boundingBox())!;
      expect(box.y).toBeGreaterThan(field.y + field.height);
      expect(box.y + box.height).toBeLessThan(guides.y);
      expect(box.width).toBeLessThan(650);
      await search.fill('fascia');
      await expect(page.getByTestId(GUIDES)).toHaveCount(0);

      await page.goto('/learn');
      await expect(page.getByTestId('learn-handbook').locator('ol a')).toHaveCount(10);
      await expect(page.getByRole('main').locator('img')).toHaveCount(0);
    });
  }
}

test('both banners follow the language switch', async ({ page }) => {
  for (const [path, testId, file] of [
    ['/journey', PROGRESS, '/journey/progress-tracking'],
    ['/practices/library', GUIDES, '/learn/guides'],
  ] as const) {
    await page.goto(path);
    await expectImage(page, testId, `${file}-en.webp`);
    await switchLanguage(page, 'en', 'bg');
    await expectImage(page, testId, `${file}-bg.webp`);
    await switchLanguage(page, 'bg', 'en');
  }
});

test('hydration banners exist but are shown nowhere', async ({ page }) => {
  for (const locale of ['bg', 'en']) {
    expect(existsSync(`public/images/learn/hydration-guide-${locale}.webp`)).toBe(true);
  }
  for (const path of ['/', '/learn', '/journey', '/practices', '/practices/programs', '/practices/free-videos']) {
    await page.goto(path);
    await expect(page.locator('img[src*="hydration-guide"]'), path).toHaveCount(0);
  }
});

test.describe('signed in', () => {
  test.use({ storageState: AUTH_STORAGE_STATE });

  test('Journey shows the same card with the account counters above the dashboard', async ({ page }) => {
    const summaryResponse = page.waitForResponse((r) => r.url().includes('/api/practice-sessions/summary'));
    await page.goto('/journey');
    const summary = await (await summaryResponse).json();
    await expectImage(page, PROGRESS, '/journey/progress-tracking-en.webp');

    const card = page.getByTestId('journey-progress-card');
    await expect(card.getByRole('heading', { level: 1, name: 'Your journey' })).toBeVisible();
    for (const [stat, value] of [
      ['streak-stat', summary.streakDays],
      ['practices-completed-stat', summary.sessionsCompleted],
      ['minutes-stat', summary.totalMinutes],
    ] as const) {
      await expect(page.getByTestId(stat)).toHaveCount(1);
      await expect(card.getByTestId(stat).locator('p').first()).toHaveText(String(value));
    }
    await expect(page.getByText('These numbers are from this device only.')).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Your programs', 'Favorites', 'Recent practice', 'Your notes']);
  });
});
