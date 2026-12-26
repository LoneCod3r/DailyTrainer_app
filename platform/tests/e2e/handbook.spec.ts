import type { Locator } from '@playwright/test';
import { test, expect } from './fixtures/base';
import { switchLanguage } from './fixtures/language-helpers';

// Every handbook chapter has one page (modules/kuko-way/handbook.ts). Start
// Here walks six of them as the beginner path, Learn lists the ten that explain
// KUKO WAY, and the Library lists the practical guide.

const LEARN_HREFS = [
  '/practices/start-here/vavedenie',
  '/practices/start-here/kakvo-e-kuko-way',
  '/practices/start-here/nashite-ubezhdeniya',
  '/practices/start-here/osnovi-na-fastsiyata',
  '/practices/start-here/kakvo-da-ochakvate',
  '/learn/razvitie-na-obuchenieto',
  '/learn/kakvo-e-fastsiya',
  '/learn/kakvo-e-fastsialna-manevra',
  '/learn/zoni-na-tyaloto',
  '/learn/osnovi-na-tyaloto',
];
// Learn's own links: chapters whose page is a Start Here step carry their context.
const LEARN_LINKS = LEARN_HREFS.map((href) => (href.startsWith('/learn/') ? href : `${href}?from=learn`));
const START_HERE_HREFS = [...LEARN_HREFS.slice(0, 4), '/practices/start-here/saveti-za-nachalo', LEARN_HREFS[4]];
const GUIDE_HREF = '/practices/start-here/saveti-za-nachalo';

const LABELS = {
  en: { previous: /^Previous/, next: /^Next/, step: (n: number) => `Step ${n} of 6`, anyStep: /Step \d of 6/, startHere: '← Start Here', learn: '← Learn', library: '← Library', learnLabel: 'Discover KUKO WAY', guides: 'Practical guides' },
  bg: { previous: /^Назад/, next: /^Напред/, step: (n: number) => `Стъпка ${n} от 6`, anyStep: /Стъпка \d от 6/, startHere: '← Започни тук', learn: '← Знание', library: '← Библиотека', learnLabel: 'Опознай KUKO WAY', guides: 'Ръководства' },
};

const hrefsOf = (links: Locator) => links.evaluateAll((els) => els.map((el) => el.getAttribute('href')));

for (const locale of ['en', 'bg'] as const) {
  test(`Learn lists its ten chapters, Start Here keeps its six, the Library only the guide (${locale})`, async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);

    await page.goto('/practices/start-here');
    await expect(page.getByRole('main').locator('a[href^="/practices/start-here/"] h3')).toHaveCount(6);

    await page.goto('/learn');
    await expect(page.getByTestId('learn-handbook').locator('ol a')).toHaveCount(10);
    expect(await hrefsOf(page.getByTestId('learn-handbook').locator('ol a'))).toEqual(LEARN_LINKS);
    // Articles belong to the Library.
    await expect(page.getByRole('main').locator('a[href^="/blog"]')).toHaveCount(0);

    await page.goto('/practices/library');
    const main = page.getByRole('main');
    await expect(main.locator('a[href^="/practices/"]').first()).toBeVisible();
    const library = await hrefsOf(main.getByRole('link'));
    expect(library.filter((href) => LEARN_HREFS.includes(href!.split('?')[0]))).toEqual([]);
    expect(library).toContain(`${GUIDE_HREF}?from=library`);
    // Programs, videos and courses have their own places.
    expect(library.filter((href) => /programs|free-videos|youtube|courses/.test(href!))).toEqual([]);
  });
}

for (const locale of ['en', 'bg'] as const) {
  for (const width of [1280, 1024, 768, 375]) {
    test(`Learn shows its chapters in ${width < 768 ? 'one column' : 'two columns of five'} under centred headings (${locale}, ${width}px)`, async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/learn');
      const links = page.getByTestId('learn-handbook').locator('ol a');
      await expect(links).toHaveCount(10);
      const boxes = await links.evaluateAll(async (els) => {
        await document.fonts.ready;
        return els.map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { x, y, width, height };
        });
      });
      const perColumn = width < 768 ? 10 : 5;
      for (const [i, box] of boxes.entries()) {
        const first = boxes[i - (i % perColumn)];
        expect(Math.abs(box.x - first.x), `column of ${i + 1}`).toBeLessThan(1);
        // Down the column in chapter order; both columns start level.
        if (i % perColumn) expect(box.y, `order of ${i + 1}`).toBeGreaterThanOrEqual(boxes[i - 1].y + boxes[i - 1].height);
        else expect(Math.abs(box.y - boxes[0].y)).toBeLessThan(1);
      }
      if (perColumn === 5) {
        // From 1024px up the columns are equal and set apart — by about one
        // more column at 1280px. Each title is on one line, level with its
        // neighbour.
        const items = await page.getByTestId('learn-handbook').locator('ol > li').evaluateAll((els) =>
          els.map((el) => ({ x: el.getBoundingClientRect().x, width: el.getBoundingClientRect().width })),
        );
        const gap = items[5].x - (items[0].x + items[0].width);
        if (width >= 1024) expect(Math.abs(items[0].width - items[5].width)).toBeLessThan(1);
        if (width === 1280) expect(Math.abs(gap - items[0].width)).toBeLessThan(20);
        else expect(gap).toBeGreaterThan(30);
        for (const box of boxes) expect(Math.abs(box.height - boxes[0].height)).toBeLessThan(1);
        for (let i = 0; i < 5; i++) expect(Math.abs(boxes[i].y - boxes[i + 5].y)).toBeLessThan(1);
      }

      // Chapter 06 has a shorter title in this list only.
      await expect(links.nth(5).locator('span').nth(1)).toHaveText(locale === 'bg' ? 'Развитие на обучението' : 'Training Development');

      // Numbered text links, not cards: no border, background or shadow.
      for (const [i, link] of (await links.all()).entries()) await expect(link).toContainText(String(i + 1).padStart(2, '0'));
      const first = links.first();
      await expect(first).toHaveCSS('border-top-width', '0px');
      await expect(first).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(first).toHaveCSS('box-shadow', 'none');
      const [, title, arrow] = await first.locator('span').all();
      await expect(title).toHaveCSS('text-decoration-line', 'none');
      // Hovering changes the title's colour and, on desktop, shows the arrow;
      // phones and tablets always show it.
      await expect(arrow).toHaveCSS('opacity', width < 1024 ? '1' : '0');
      const colour = await title.evaluate((el) => getComputedStyle(el).color);
      await first.hover();
      await expect(arrow).toHaveCSS('opacity', '1');
      await expect(title).not.toHaveCSS('color', colour);

      // The text of both headings is centred on the page.
      const headings = page.getByRole('main').getByRole('heading');
      await expect(headings).toHaveText(locale === 'bg' ? ['Знание', 'Опознай KUKO WAY'] : ['Learn', 'Discover KUKO WAY']);
      await expect(page.getByRole('main').locator('h1 + p')).toHaveText(
        locale === 'bg'
          ? 'Научи повече за метода, фасцията и връзката с тялото.'
          : 'Learn more about the method, fascia, and the connection with your body.',
      );
      const offCentre = await headings.evaluateAll((els) =>
        els.map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const text = range.getBoundingClientRect();
          return Math.abs((text.left + text.right) / 2 - document.documentElement.clientWidth / 2);
        }),
      );
      expect(Math.max(...offCentre)).toBeLessThan(2);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }
}

for (const locale of ['en', 'bg'] as const) {
  test(`Learn fits phone screens: headings, subtitle and chapter titles fully visible (${locale})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
    await page.goto('/learn');
    const main = page.getByRole('main');
    await expect(main.locator('ol a')).toHaveCount(10);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [375, 390, 412, 430]) {
      await page.setViewportSize({ width, height: 915 });
      const texts = await main.locator('h1, h1 + p, h2, ol a > span:nth-child(2)').evaluateAll((els) =>
        els.map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const { left, right, top, bottom } = range.getBoundingClientRect();
          return { tag: el.tagName, left, right, top, bottom, lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size };
        }),
      );
      expect(texts).toHaveLength(13);
      for (const [i, text] of texts.entries()) {
        const label = `${width}px: ${text.tag} ${i}`;
        expect(text.left, label).toBeGreaterThanOrEqual(16);
        expect(text.right, label).toBeLessThanOrEqual(width - 16);
        expect(text.lines, label).toBe(text.tag === 'P' ? 2 : 1);
        if (text.tag !== 'SPAN') expect(Math.abs((text.left + text.right) / 2 - width / 2), label).toBeLessThan(2);
      }
      const [, subtitle, heading] = texts;
      expect(heading.top - subtitle.bottom).toBeLessThan(32);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });

  test(`chapter 06 keeps its full title on its own page, in previous/next and in search (${locale})`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
    const full = locale === 'bg' ? 'Развитие на обучението по фасциални маневри' : 'Development of Fascial Maneuver Training';
    await page.goto('/learn');
    await page.getByTestId('learn-handbook').locator('ol a').nth(5).click();
    await expect(page).toHaveURL('/learn/razvitie-na-obuchenieto');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(full);

    await page.goto('/practices/start-here/kakvo-da-ochakvate?from=learn');
    await expect(page.getByRole('main').getByRole('link', { name: LABELS[locale].next })).toContainText(full);

    await page.goto('/practices/library');
    await page.getByRole('main').getByRole('searchbox').fill(full);
    const result = page.getByRole('main').locator('a[href="/learn/razvitie-na-obuchenieto"]').first();
    await expect(result).toContainText(full);
  });
}

for (const locale of ['en', 'bg'] as const) {
  const l = LABELS[locale];

  test.describe(`chapter navigation follows where it was opened from (${locale})`, () => {
    test.beforeEach(async ({ context, baseURL }) => {
      await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
    });

    test('Learn: a Learn label and back link, and previous/next through all ten chapters', async ({ page }) => {
      test.slow(); // walks ten pages
      await page.goto('/learn');
      const main = page.getByRole('main');
      await page.getByTestId('learn-handbook').locator('ol a').first().click();
      for (let i = 0; i < LEARN_LINKS.length; i++) {
        await expect(page).toHaveURL(LEARN_LINKS[i]);
        await expect(main.getByRole('link', { name: l.learn, exact: true })).toHaveAttribute('href', '/learn');
        await expect(main.getByText(l.anyStep)).toHaveCount(0);
        if (LEARN_LINKS[i].includes('?')) await expect(main.getByText(l.learnLabel, { exact: true })).toBeVisible();
        await expect(main.locator('a[href="/practices/start-here"]')).toHaveCount(0);
        const previous = main.getByRole('link', { name: l.previous });
        if (i === 0) await expect(previous).toHaveCount(0);
        else await expect(previous).toHaveAttribute('href', LEARN_LINKS[i - 1]);
        const next = main.getByRole('link', { name: l.next });
        await expect(next).toHaveAttribute('href', LEARN_LINKS[i + 1] ?? '/practices');
        if (i < LEARN_LINKS.length - 1) await next.click();
      }
    });

    test('Library: the guide is a practical guide with a way back, not a step', async ({ page }) => {
      await page.goto('/practices/library');
      const main = page.getByRole('main');
      await page.getByTestId('library-guides').getByRole('link').click();
      await expect(page).toHaveURL(`${GUIDE_HREF}?from=library`);
      await expect(main.getByText(l.guides, { exact: true })).toBeVisible();
      await expect(main.getByText(l.anyStep)).toHaveCount(0);
      await expect(main.getByRole('navigation')).toHaveCount(0);
      await expect(main.locator('a[href^="/practices/start-here"]')).toHaveCount(0);
      await main.getByRole('link', { name: l.library, exact: true }).click();
      await expect(page).toHaveURL('/practices/library');
    });

    test('Start Here and direct links: the six steps, unchanged', async ({ page }) => {
      test.slow();
      await page.goto('/practices/start-here');
      const main = page.getByRole('main');
      expect(await hrefsOf(main.locator('a:has(h3)'))).toEqual(START_HERE_HREFS);
      for (let i = 0; i < START_HERE_HREFS.length; i++) {
        await page.goto(START_HERE_HREFS[i]);
        await expect(main.getByText(l.step(i + 1))).toBeVisible();
        await expect(main.getByRole('link', { name: l.startHere, exact: true })).toHaveAttribute('href', '/practices/start-here');
        const previous = main.getByRole('link', { name: l.previous });
        const next = main.getByRole('link', { name: l.next });
        if (i === 0) await expect(previous).toHaveCount(0);
        else await expect(previous).toHaveAttribute('href', START_HERE_HREFS[i - 1]);
        if (i === START_HERE_HREFS.length - 1) await expect(next).toHaveCount(0);
        else await expect(next).toHaveAttribute('href', START_HERE_HREFS[i + 1]);
      }
    });

    test('an unknown or mismatched context falls back to the Start Here step', async ({ page }) => {
      for (const [url, step] of [
        [`${GUIDE_HREF}?from=learn`, 5],
        [`${GUIDE_HREF}?from=`, 5],
        [`${GUIDE_HREF}?from=library&from=learn`, 5],
        [`${LEARN_HREFS[0]}?from=library`, 1],
        [`${LEARN_HREFS[4]}?from=%3Cscript%3E`, 6],
      ] as const) {
        await page.goto(url);
        await expect(page.getByRole('main').getByText(l.step(step))).toBeVisible();
        await expect(page.getByRole('link', { name: l.startHere, exact: true })).toBeVisible();
      }
    });
  });
}

test('switching language keeps the context a chapter was opened with', async ({ page }) => {
  await page.goto(LEARN_LINKS[0]);
  await expect(page.getByRole('link', { name: LABELS.en.learn, exact: true })).toBeVisible();
  await switchLanguage(page, 'en', 'bg');
  await expect(page.getByRole('link', { name: LABELS.bg.learn, exact: true })).toBeVisible();
  await expect(page).toHaveURL(LEARN_LINKS[0]);
});

test('a chapter that moved to Learn redirects from its old Start Here URL', async ({ page }) => {
  await page.goto('/practices/start-here/kakvo-e-fastsiya');
  await expect(page).toHaveURL('/learn/kakvo-e-fastsiya');
  await expect(page.getByRole('heading', { level: 1, name: 'What Is Fascia?' })).toBeVisible();
  await expect(page.getByRole('link', { name: '← Learn' })).toBeVisible();
});

test('a Start Here chapter requested under Learn redirects to Start Here', async ({ page }) => {
  await page.goto('/learn/vavedenie');
  await expect(page).toHaveURL('/practices/start-here/vavedenie');
});

test('Start Here walks only its own chapters and ends without a "next" step', async ({ page }) => {
  await page.goto('/practices/start-here/kakvo-da-ochakvate');
  await expect(page.getByText('Step 6 of 6')).toBeVisible();
  // The sequence ends here: no "next" link, no Body Scan prompt — only a way
  // back to the Start Here index.
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: /^Next\b/ })).toHaveCount(0);
  await expect(main.locator('a[href="/practices/body-scan-1"]')).toHaveCount(0);
  await expect(main.getByRole('link', { name: 'Explore KUKO WAY →', exact: true })).toHaveAttribute(
    'href',
    '/practices/start-here',
  );
  await expect(main.getByRole('link', { name: 'Our Beliefs', exact: true })).toHaveCount(0);
  // Its previous chapter is a Start Here one, not a Learn chapter.
  await expect(page.getByRole('link', { name: 'Previous Tips for Getting Started' })).toHaveAttribute(
    'href',
    '/practices/start-here/saveti-za-nachalo',
  );
});

test('Library search still finds Learn chapters and programs, as labelled results on the All tab only', async ({ page }) => {
  await page.goto('/practices/library?q=fascia');
  const learn = page.getByTestId('library-results-learn');
  await expect(learn.getByRole('heading', { name: 'Learn', exact: true })).toBeVisible();
  await expect(learn.getByRole('link', { name: /What Is Fascia\?/ })).toHaveAttribute('href', '/learn/kakvo-e-fastsiya');
  await page.getByRole('button', { name: 'Practices', exact: true }).click();
  await expect(learn).toHaveCount(0);

  await page.goto('/practices/library?q=7%20Day%20Reset');
  const programs = page.getByTestId('library-results-programs');
  await expect(programs.getByRole('link')).toHaveAttribute('href', '/practices/programs/7-days');

  // Clearing the search returns to the Library's own materials.
  await page.getByPlaceholder('Search the library…').fill('');
  await expect(programs).toHaveCount(0);
  await expect(page.getByTestId('library-guides').getByRole('link')).toHaveCount(1);
});

test('published articles are listed in and found from the Library', async ({ page }) => {
  // Articles are database content: skip where none are published.
  await page.goto('/practices/library');
  const articles = page.getByTestId('library-articles');
  test.skip((await articles.count()) === 0, 'no published articles');
  await page.getByRole('button', { name: 'Articles', exact: true }).click();
  const first = articles.locator('li a').first();
  const href = (await first.getAttribute('href'))!;
  expect(href).toMatch(/^\/blog\/./);
  const title = await first.locator('span span').first().innerText();
  await page.getByPlaceholder('Search the library…').fill(title);
  await expect(articles.locator(`a[href="${href}"]`)).toBeVisible();
});

test('Learn is knowledge only — no video listings; videos stay under Practice', async ({ page }) => {
  await page.goto('/learn');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Learn' })).toBeVisible();
  await expect(main.locator('img[src*="img.youtube.com"]')).toHaveCount(0);
  await expect(main.locator('a[href*="youtube.com"], a[href^="/practices/free-videos"], iframe')).toHaveCount(0);
  await expect(main.getByRole('heading', { name: /^videos?$/i })).toHaveCount(0);

  // The canonical entry point for videos: the Practice menu.
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('button', { name: 'Practice: Show' }).click();
  await nav.getByRole('link', { name: 'Free Videos' }).click();
  await expect(page).toHaveURL('/practices/free-videos');
  await expect(page.locator('img[src*="img.youtube.com"]').first()).toBeVisible();
});
