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

    // The membership card first, then the four programs.
    const cards = page.getByRole('main').locator('[data-testid^="future-product-"], [data-testid^="program-tile-"]');
    await expect(cards).toHaveCount(5);
    await expect(cards.first()).toHaveAttribute('data-testid', 'future-product-monthly-membership');

    for (const [slug, title] of PROGRAMS_EN) {
      const tile = page.getByTestId(`program-tile-${slug}`);
      await expect(tile).toBeVisible();
      await expect(tile).toHaveAccessibleName(`${title} View program`);
      // Still opens the program overview (access is checked there), never a checkout.
      await expect(tile).toHaveAttribute('href', `/practices/programs/${slug}`);
      // The link is the card's only text: no title, description, status or price.
      await expect(tile).toHaveText('View program');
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

  // The membership card and the four programs share one row on desktops, two
  // columns on tablets, one on phones, all the same size. Each program card is
  // its banner (which has the program name drawn in) above a small footer with
  // the link.
  for (const locale of ['en', 'bg'] as const) {
    for (const [width, columns] of [[1440, 5], [1280, 5], [1024, 5], [1000, 2], [768, 2], [640, 2], [600, 1], [375, 1], [320, 1]] as const) {
      test(`the five cards sit ${columns} per row, banner above the link (${locale}, ${width}px)`, async ({ page, context, baseURL }) => {
        await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/practices/programs');
        await page.evaluate(() => document.fonts.ready);
        const membership = (await page.getByTestId('future-product-monthly-membership').boundingBox())!;
        const tiles = await Promise.all(
          PROGRAMS_EN.map(async ([slug]) => {
            const tile = page.getByTestId(`program-tile-${slug}`);
            const [card, img, link] = await Promise.all([
              tile.boundingBox(),
              tile.locator('img').boundingBox(),
              tile.getByText(locale === 'bg' ? 'Виж програмата' : 'View program', { exact: true }).boundingBox(),
            ]);
            return { card: card!, img: img!, link: link! };
          }),
        );
        const cards = [membership, ...tiles.map((tile) => tile.card)];
        for (const [i, card] of cards.entries()) {
          expect(Math.abs(card.width - membership.width)).toBeLessThanOrEqual(1);
          expect(Math.abs(card.height - membership.height)).toBeLessThanOrEqual(1);
          // Same row: level with the previous card. New row: entirely below it.
          if (i % columns) {
            const previous = cards[i - 1];
            expect(card.x).toBeGreaterThan(previous.x + previous.width);
            expect(Math.abs(card.y - previous.y)).toBeLessThanOrEqual(1);
          } else if (i) {
            expect(card.y).toBeGreaterThan(cards[i - 1].y + cards[i - 1].height - 1);
          }
        }
        for (const [i, { card, img, link }] of tiles.entries()) {
          const wide = i === 3;
          const fit = await page
            .getByTestId(`program-tile-${PROGRAMS_EN[i][0]}`)
            .locator('img')
            .evaluate((el) => [getComputedStyle(el).objectFit, getComputedStyle(el).objectPosition]);
          expect(fit[0]).toBe('cover');
          const [x, y] = fit[1].split(' ').map((value) => parseFloat(value) / 100);
          // The banner spans the card's width, centred above the footer.
          expect(Math.abs(img.width - card.width)).toBeLessThanOrEqual(3);
          expect(Math.abs(img.y - card.y - (link.y - img.y - img.height))).toBeLessThanOrEqual(3);
          // At least 72% of its width shows (80% on the 28-day one), with the
          // name in view and, on the 28-day banner, the whole person too
          // (11.5–45% across, 24–92% down; name up to 89%). The logo starts
          // 11.5% down.
          const ratio = 1747 / 900;
          const shownX = Math.min(1, img.width / (img.height * ratio));
          const shownY = Math.min(1, (img.height * ratio) / img.width);
          expect(shownX).toBeGreaterThan(wide ? 0.8 : 0.715);
          expect((1 - shownX) * x).toBeLessThan(wide ? 0.115 : 0.305);
          expect((1 - shownX) * x + shownX).toBeGreaterThan(wide ? 0.89 : 0.695);
          expect((1 - shownY) * y).toBeLessThan(wide ? 0.24 : 0.115);
          expect((1 - shownY) * y + shownY).toBeGreaterThan(wide ? 0.92 : 0.705);
          expect(link.y).toBeGreaterThanOrEqual(img.y + img.height - 1);
          expect(card.y + card.height - link.y).toBeLessThan(50);
          expect(link.y + link.height).toBeLessThanOrEqual(card.y + card.height);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      });
    }
  }

  // The link's footer has the colour its banner fades into (one per program,
  // the same in both themes), with dark text on it.
  for (const theme of ['light', 'dark'] as const) {
    test(`the link's footer continues the banner's bottom colour (${theme})`, async ({ page }) => {
      await page.goto('/practices/programs');
      if (theme === 'dark') await page.evaluate(() => document.documentElement.classList.add('dark'));
      for (const [slug] of PROGRAMS_EN) {
        const link = page.getByTestId(`program-tile-${slug}`).getByText('View program', { exact: true });
        const { footer, backdrop, contrast } = await link.evaluate((el) => {
          const channels = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
          const luminance = (color: string) => {
            const [r, g, b] = channels(color).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const style = getComputedStyle(el);
          return {
            footer: channels(style.backgroundColor),
            backdrop: channels(getComputedStyle(el.previousElementSibling!).backgroundImage.match(/rgba?\([^)]*\)/g)!.pop()!),
            contrast: (luminance(style.backgroundColor) + 0.05) / (luminance(style.color) + 0.05),
          };
        });
        expect(footer).toEqual(backdrop);
        expect(contrast).toBeGreaterThan(4.5);
      }
    });
  }

  // The English page uses the English banners (reset-<slug>-en.png); the
  // Bulgarian test below checks the Bulgarian ones.
  test('every program tile shows its own English banner, with the title as its alt text', async ({ page }) => {
    await page.goto('/practices/programs');
    await expect(page.getByTestId('future-product-monthly-membership').locator('img')).toHaveCount(0);
    for (const [slug, title] of PROGRAMS_EN) {
      const tile = page.getByTestId(`program-tile-${slug}`);
      const image = tile.locator('img');
      await expect(image).toHaveCount(1);
      await tile.scrollIntoViewIfNeeded();
      await expect(image).toHaveAttribute('src', new RegExp(`reset-${slug}-en\\.png`));
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(image).toHaveAttribute('alt', title);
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
    await expect(tile).toHaveAccessibleName(`${title} Виж програмата`);
    // The link is the card's only text.
    await expect(tile).toHaveText('Виж програмата');
    // The Bulgarian banner (not the English "-en" one), actually loaded.
    const image = tile.locator('img');
    await expect(image).toHaveAttribute('src', new RegExp(`reset-${slug}\\.png`));
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  }

  const main = page.getByRole('main');
  await expect(main).not.toContainText(PRICE_TEXT);
  await expect(main).not.toContainText(OLD_OFFERS);
  // The old "Предстои" section heading is gone ("Предстои" is now only the card's badge).
  await expect(main.getByRole('heading', { name: 'Предстои' })).toHaveCount(0);
});
