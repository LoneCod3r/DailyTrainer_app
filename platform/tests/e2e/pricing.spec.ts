import { test, expect } from './fixtures/base';
import { AUTH_STORAGE_STATE } from './fixtures/data';

// The website no longer sells Reset Programs or memberships. The Programs page
// shows a "Monthly membership – Coming soon" card (no price, no link, only an
// inactive action) first, then the four Reset Programs — without prices. The
// old future offers (KUKO WAY Community / Trainer) are gone. Nothing on these
// pages may reach a checkout, subscription, donation or purchase route, and
// the program checkout endpoint refuses every request whatever the feature
// flags say (modules/commerce/checkout.service.ts).
const PAYMENT_ROUTE = /\/api\/(membership|donations|checkout|commerce|webhooks)\b|\/api\/programs\/[^/]+\/checkout|stripe\.com/;

// Any displayed price or billing period, in either language ("€19", "149 €",
// "€1,490", "/ month", "/ месец", "One-time payment", "Еднократно плащане").
const PRICE_TEXT = /€|\/\s?(month|year|месец|година)|One-time payment|Еднократно плащане/;

// The offers that were removed from the website.
const OLD_OFFERS = /KUKO WAY Community|KUKO WAY Trainer Program|KUKO WAY Premium/;

const PROGRAMS_EN: [string, string][] = [
  ['1-day', '1 Day Reset'],
  ['3-days', '3 Day Reset'],
  ['7-days', '7 Day Reset'],
  ['28-days', '28 Day Reset'],
];

const PROGRAMS_BG: [string, string][] = [
  ['1-day', 'Еднодневен ресет'],
  ['3-days', '3-дневен ресет'],
  ['7-days', '7-дневен ресет'],
  ['28-days', '28-дневен ресет'],
];

function recordPaymentCalls(page: import('@playwright/test').Page): string[] {
  const calls: string[] = [];
  page.on('request', (req) => {
    if (PAYMENT_ROUTE.test(req.url())) calls.push(req.url());
  });
  return calls;
}

test.describe('Programs page (EN)', () => {
  test('shows the Monthly membership card first, then the four Reset Programs — with no prices', async ({ page }) => {
    await page.goto('/practices/programs');

    const membership = page.getByTestId('future-product-monthly-membership');
    await expect(membership).toBeVisible();

    // One shared grid: the membership card first, then the four programs.
    const cards = membership.locator('xpath=..').locator(':scope > *');
    await expect(cards).toHaveCount(5);
    await expect(cards.first()).toHaveAttribute('data-testid', 'future-product-monthly-membership');

    for (const [slug, title] of PROGRAMS_EN) {
      const tile = page.getByTestId(`program-tile-${slug}`);
      await expect(tile).toBeVisible();
      await expect(tile).toContainText(title);
      // Still opens the program overview (access is checked there), never a checkout.
      await expect(tile).toHaveAttribute('href', `/practices/programs/${slug}`);
      await expect(tile.getByText('View program →')).toBeVisible();
      await expect(tile).not.toContainText(PRICE_TEXT);
    }

    const main = page.getByRole('main');
    await expect(main.getByTestId('price-tag')).toHaveCount(0);
    await expect(main.getByTestId('pricing-preview-note')).toHaveCount(0);
    await expect(main).not.toContainText(PRICE_TEXT);
  });

  test('the Monthly membership card has no price, no active checkout and no link', async ({ page }) => {
    const paymentCalls = recordPaymentCalls(page);
    await page.goto('/practices/programs');

    const membership = page.getByTestId('future-product-monthly-membership');
    await expect(membership.getByRole('heading', { name: 'Monthly membership' })).toBeVisible();
    await expect(membership).toContainText('Membership');
    await expect(membership).not.toContainText(PRICE_TEXT);
    await expect(membership.getByTestId('price-tag')).toHaveCount(0);

    // No link of any kind (internal, external or Skool) and a single,
    // disabled action — the "Coming soon" status is shown on the badge too.
    await expect(membership.getByRole('link')).toHaveCount(0);
    await expect(membership.locator('a')).toHaveCount(0);
    await expect(membership.getByRole('button')).toHaveCount(1);
    const cta = membership.getByRole('button', { name: 'Coming soon' });
    await expect(cta).toBeDisabled();
    await expect(membership.getByText('Coming soon', { exact: true })).toHaveCount(2);

    // Even a forced click on the disabled control goes nowhere.
    await cta.click({ force: true });
    await page.waitForTimeout(500);
    await expect(page).toHaveURL('/practices/programs');
    expect(paymentCalls).toEqual([]);
  });

  test('the old Community and Trainer offers and the "Coming soon" section are gone', async ({ page }) => {
    await page.goto('/practices/programs');
    const main = page.getByRole('main');
    await expect(main).not.toContainText(OLD_OFFERS);
    await expect(main.getByTestId('future-product-community')).toHaveCount(0);
    await expect(main.getByTestId('future-product-trainer')).toHaveCount(0);
    // The old secondary section had a "Coming soon" heading; the new card's
    // status is a badge, not a heading.
    await expect(main.getByRole('heading', { name: 'Coming soon' })).toHaveCount(0);
    // Removed 28-day tagline.
    await expect(main).not.toContainText('Four weeks, four phases');
    // A program is never presented as a purchase or a subscription.
    await expect(main).not.toContainText(/buy now|join now|subscribe/i);
  });

  // The 28 Day Reset card carries a cover image below its title, so it is
  // taller than the other four; those keep one shared height (the taller card
  // must not stretch the row).
  test('on a large desktop the five cards share one row with equal width; only the 28 Day Reset card is taller', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/practices/programs');
    const ids = ['future-product-monthly-membership', ...PROGRAMS_EN.map(([slug]) => `program-tile-${slug}`)];
    const boxes = await Promise.all(ids.map((id) => page.getByTestId(id).boundingBox()));
    const [first] = boxes;
    for (const box of boxes) {
      expect(box).not.toBeNull();
      expect(Math.abs(box!.y - first!.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(box!.width - first!.width)).toBeLessThanOrEqual(1);
    }
    const reset28 = boxes[ids.indexOf('program-tile-28-days')]!;
    for (const [i, box] of boxes.entries()) {
      if (ids[i] === 'program-tile-28-days') continue;
      expect(Math.abs(box!.height - first!.height)).toBeLessThanOrEqual(1);
    }
    expect(reset28.height).toBeGreaterThan(first!.height + 1);
  });

  test('the 28 Day Reset card shows its cover image directly below the title', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/practices/programs');
    const tile = page.getByTestId('program-tile-28-days');
    const image = tile.locator('img');
    await expect(image).toHaveCount(1);
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('src', /28-day-reset/);
    // Actually loaded, not a broken image.
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

    const [card, title, img, phases] = await Promise.all([
      tile.boundingBox(),
      tile.getByText('28 Day Reset', { exact: true }).boundingBox(),
      image.boundingBox(),
      tile.getByText('Reconnect · Reset').boundingBox(),
    ]);
    // Below the title, above the phases, inside the card's width.
    expect(img!.y).toBeGreaterThanOrEqual(title!.y + title!.height - 1);
    expect(img!.y - (title!.y + title!.height)).toBeLessThan(40);
    expect(phases!.y).toBeGreaterThanOrEqual(img!.y + img!.height - 1);
    expect(img!.x).toBeGreaterThanOrEqual(card!.x);
    expect(img!.x + img!.width).toBeLessThanOrEqual(card!.x + card!.width);
    // Clearly visible: most of the card's width, and a real height.
    expect(img!.width).toBeGreaterThan(card!.width * 0.8);
    expect(img!.height).toBeGreaterThan(80);

    // The other program cards carry no image.
    for (const [slug] of PROGRAMS_EN.filter(([slug]) => slug !== '28-days')) {
      await expect(page.getByTestId(`program-tile-${slug}`).locator('img')).toHaveCount(0);
    }
  });

  test('a program overview shows no price, no purchase UI and only an inert action', async ({ page }) => {
    const paymentCalls = recordPaymentCalls(page);
    await page.goto('/practices/programs/28-days');

    const box = page.getByTestId('program-not-available');
    await expect(box).toBeVisible();
    await expect(page.getByTestId('program-purchase')).toHaveCount(0);
    await expect(page.getByTestId('buy-program')).toHaveCount(0);
    await expect(page.getByText('Test mode', { exact: true })).toHaveCount(0);
    await expect(page.getByTestId('price-tag')).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText(PRICE_TEXT);

    const cta = box.getByRole('button', { name: 'Coming soon' });
    await expect(cta).toBeDisabled();
    await cta.click({ force: true });
    await page.waitForTimeout(500);
    await expect(page).toHaveURL('/practices/programs/28-days');
    expect(paymentCalls).toEqual([]);
    await expect(page.getByRole('main')).not.toContainText(/buy now|join now|subscribe/i);
  });

  test('the program checkout endpoint refuses visitors, whatever the feature flags say', async ({ page }) => {
    const res = await page.request.post('/api/programs/1-day/checkout');
    expect(res.status()).toBe(403);
    expect((await res.json()).error.code).toBe('CHECKOUT_DISABLED');
  });
});

test.describe('Programs (signed in, no access)', () => {
  test.use({ storageState: AUTH_STORAGE_STATE });

  test('a member sees no price, cannot start a checkout and is not granted access', async ({ page }) => {
    const paymentCalls = recordPaymentCalls(page);
    await page.goto('/practices/programs/1-day');
    const box = page.getByTestId('program-not-available');
    await expect(box).toBeVisible();
    await expect(page.getByTestId('price-tag')).toHaveCount(0);
    await expect(page.getByTestId('buy-program')).toHaveCount(0);
    await box.getByRole('button', { name: 'Coming soon' }).click({ force: true });
    await page.waitForTimeout(500);
    expect(paymentCalls).toEqual([]);

    // A direct API call by a signed-in member is refused too.
    const res = await page.request.post('/api/programs/1-day/checkout');
    expect(res.status()).toBe(403);
    expect((await res.json()).error.code).toBe('CHECKOUT_DISABLED');

    // Still no access to the days afterwards.
    await page.goto('/practices/programs/1-day/day/1');
    await expect(page.getByTestId('program-no-access')).toBeVisible();
  });
});

test('Bulgarian: "Месечен абонамент" / "Очаквайте скоро", Bulgarian program names, no prices', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
  await page.goto('/practices/programs');

  const membership = page.getByTestId('future-product-monthly-membership');
  await expect(membership.getByRole('heading', { name: 'Месечен абонамент' })).toBeVisible();
  await expect(membership.getByRole('button', { name: 'Очаквайте скоро' })).toBeDisabled();
  await expect(membership.getByRole('link')).toHaveCount(0);

  // The Bulgarian header shows "Членство" and "Предстои" on two separate lines.
  const label = await membership.getByText('Членство', { exact: true }).boundingBox();
  const badge = await membership.getByText('Предстои', { exact: true }).boundingBox();
  expect(badge!.y).toBeGreaterThanOrEqual(label!.y + label!.height - 1);

  for (const [slug, title] of PROGRAMS_BG) {
    const tile = page.getByTestId(`program-tile-${slug}`);
    await expect(tile).toContainText(title);
    await expect(tile.getByText('Виж програмата →')).toBeVisible();
  }
  const longest = page.getByTestId('program-tile-28-days');
  await expect(longest).toContainText('Освобождаване · Възстановяване ·');
  await expect(longest).toContainText('Свързване · Рестарт');
  await expect(longest).not.toContainText('Четири седмици, четири фази');

  const main = page.getByRole('main');
  await expect(main).not.toContainText(PRICE_TEXT);
  await expect(main).not.toContainText(OLD_OFFERS);
  // The old "Предстои" section heading is gone ("Предстои" is now only the card's badge).
  await expect(main.getByRole('heading', { name: 'Предстои' })).toHaveCount(0);
});
