import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/base';
import { PRACTICE_WITH_INSTRUCTIONS } from './fixtures/data';
import { switchLanguage } from './fixtures/language-helpers';
// Content modules with type-only imports, so they load here as plain data.
import { practitionerGuide } from '../../modules/kuko-way/content/practitioner-guide';
import { startHereSections } from '../../modules/kuko-way/content/start-here';

// The practitioner's guide "What to Expect on Your Journey Back to Yourself"
// leads the Start Here "What to Expect" step; the handbook chapter follows,
// unchanged, under "More from the Handbook". Practice pages and the Practice
// hub link to it.

const PAGE = '/practices/start-here/kakvo-da-ochakvate';
const chapter = startHereSections.find((s) => s.id === 'what-to-expect')!;

const UI = {
  bg: {
    nav: 'На тази страница',
    handbook: 'Подробно от наръчника',
    handbookNote: 'Актуалните насоки за безопасност са представени в ръководството по-горе. Следвай тях, когато указанията се различават.',
    organReset: 'Рестарт на органите',
    discomfortLink: 'Какво да направиш, ако усетиш дискомфорт →',
    hubLink: 'Какво да очакваш →',
    otherLanguage: /[A-Za-z]{3,}/,
  },
  en: {
    nav: 'On this page',
    handbook: 'More from the Handbook',
    handbookNote: 'The current safety guidance is provided in the guide above. Follow that guidance wherever instructions differ.',
    organReset: 'Organ Reset',
    discomfortLink: 'What to do if you experience discomfort →',
    hubLink: 'What to expect →',
    otherLanguage: /[А-Яа-я]/,
  },
} as const;

async function setLocale(page: Page, locale: 'bg' | 'en', baseURL: string) {
  await page.context().addCookies([{ name: 'ptd_locale', value: locale, url: baseURL }]);
}

for (const locale of ['bg', 'en'] as const) {
  test.describe(`practitioner's guide (${locale})`, () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await setLocale(page, locale, baseURL!);
    });

    test('leads the "What to Expect" step with all five sections, in this language only', async ({ page }) => {
      await page.goto(PAGE);
      // Still the handbook chapter's page: its title, one h1.
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(chapter.title[locale]!);
      await expect(page.locator('h1')).toHaveCount(1);

      const guide = page.getByTestId('practitioner-guide');
      const sections = guide.getByTestId('guide-section');
      await expect(sections).toHaveCount(5);
      await expect(sections.getByRole('heading', { level: 2 })).toHaveText(practitionerGuide.map((s) => s.title[locale]!));
      for (const [i, section] of practitionerGuide.entries()) {
        await expect(sections.nth(i)).toHaveAttribute('id', section.id);
        await expect(sections.nth(i)).toContainText(section.eyebrow[locale]!);
        for (const paragraph of section.paragraphs ?? []) await expect(sections.nth(i)).toContainText(paragraph[locale]!);
        for (const topic of section.topics ?? []) {
          await expect(sections.nth(i).getByRole('heading', { level: 3, name: topic.title[locale]!, exact: true })).toBeVisible();
          await expect(sections.nth(i)).toContainText(topic.text[locale]!);
        }
      }
      await expect(guide.getByTestId('guide-highlight')).toHaveText(
        practitionerGuide.filter((s) => s.highlight).map((s) => s.highlight![locale]!),
      );

      // Only this language's text in the guide (the brand name aside).
      expect((await guide.innerText()).replace(/KUKO WAY/g, '')).not.toMatch(UI[locale].otherLanguage);
    });

    test('shows the eight care recommendations as cards and the 112 warning', async ({ page }) => {
      await page.goto(PAGE);
      const care = practitionerGuide.find((s) => s.id === 'discomfort')!;
      const cards = page.getByTestId('guide-cards').getByRole('listitem');
      await expect(cards).toHaveCount(8);
      await expect(cards.getByRole('heading', { level: 3 })).toHaveText(care.cards!.map((c) => c.title[locale]!));
      for (const [i, card] of care.cards!.entries()) await expect(cards.nth(i)).toContainText(card.text[locale]!);

      const warning = page.getByTestId('guide-emergency');
      await warning.scrollIntoViewIfNeeded();
      await expect(warning).toBeVisible();
      await expect(warning).toHaveAttribute('role', 'alert');
      await expect(warning).toContainText(care.warning!.title[locale]!);
      await expect(warning).toContainText(care.warning!.text[locale]!);
      await expect(warning).toContainText('112');
    });

    test('links every section from the in-page navigation', async ({ page }) => {
      await page.goto(PAGE);
      const nav = page.getByRole('navigation', { name: UI[locale].nav });
      const links = nav.getByRole('link');
      await expect(links).toHaveText([...practitionerGuide.map((s) => s.navLabel[locale]!), UI[locale].handbook]);
      for (const [i, section] of practitionerGuide.entries()) await expect(links.nth(i)).toHaveAttribute('href', `#${section.id}`);
      await expect(links.last()).toHaveAttribute('href', '#handbook');

      await links.nth(4).click();
      await expect(page).toHaveURL(`${PAGE}#discomfort`);
      await expect(page.locator('#discomfort-title')).toBeInViewport();
      await links.last().click();
      await expect(page).toHaveURL(`${PAGE}#handbook`);
      await expect(page.locator('#handbook-title')).toBeInViewport();
    });

    test('keeps the handbook chapter in full, unchanged, under its own heading', async ({ page }) => {
      await page.goto(PAGE);
      const handbook = page.locator('#handbook');
      await expect(handbook.getByRole('heading', { level: 2 })).toHaveText(UI[locale].handbook);
      await expect(handbook.getByRole('heading', { level: 3 })).toHaveText(chapter.subsections!.map((s) => s.title[locale]!));
      // Every paragraph of the chapter, word for word, in order.
      const expected = [...(chapter.paragraphs ?? []), ...chapter.subsections!.flatMap((s) => s.paragraphs)].map((p) => p[locale]!);
      await expect(handbook.locator('p:not([data-testid="handbook-note"])')).toHaveText(expected);
      // The guide comes first, the chapter after it.
      const guideFirst = await page.evaluate(() => {
        const guide = document.querySelector('[data-testid="practitioner-guide"]');
        const chapterEl = document.getElementById('handbook');
        return Boolean(guide && chapterEl && guide.compareDocumentPosition(chapterEl) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      expect(guideFirst).toBe(true);
    });

    test('says under "More from the Handbook" that the guide above is the current safety guidance', async ({ page }) => {
      await page.goto(PAGE);
      const handbook = page.locator('#handbook');
      const note = handbook.getByTestId('handbook-note');
      await expect(note).toHaveText(UI[locale].handbookNote);
      // Right under the heading, before the chapter's own text.
      const [headingBox, noteBox, firstParagraphBox] = await Promise.all([
        handbook.getByRole('heading', { level: 2 }).boundingBox(),
        note.boundingBox(),
        handbook.locator('p:not([data-testid="handbook-note"])').first().boundingBox(),
      ]);
      expect(headingBox!.y + headingBox!.height).toBeLessThanOrEqual(noteBox!.y);
      expect(noteBox!.y + noteBox!.height).toBeLessThanOrEqual(firstParagraphBox!.y);
    });

    test('names "Organ Reset" as on the site and links to the practice', async ({ page }) => {
      await page.goto(PAGE);
      const cards = page.getByTestId('guide-cards');
      const link = cards.getByRole('link', { name: UI[locale].organReset, exact: true });
      await expect(link).toHaveAttribute('href', '/practices/restart-na-organite');
      await expect(cards).not.toContainText('Орган ресет');
      await link.click();
      await expect(page).toHaveURL('/practices/restart-na-organite');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(UI[locale].organReset);
    });

    test('is linked from every practice page, next to the disclaimer, and from the Practice hub', async ({ page }) => {
      await page.goto(`/practices/${PRACTICE_WITH_INSTRUCTIONS}`);
      const link = page.getByRole('link', { name: UI[locale].discomfortLink, exact: true });
      await expect(link).toHaveAttribute('href', `${PAGE}#discomfort`);
      // Right above the disclaimer, at the end of the page.
      await expect(link.locator('xpath=following-sibling::p[1]')).toContainText(locale === 'bg' ? 'не замества медицинска диагностика' : 'does not replace medical diagnosis');
      await link.click();
      await expect(page).toHaveURL(`${PAGE}#discomfort`);
      await expect(page.locator('#discomfort-title')).toBeInViewport();

      await page.goto('/practices');
      const hubLink = page.getByTestId('practices-about').getByRole('link', { name: UI[locale].hubLink, exact: true });
      await expect(hubLink).toHaveAttribute('href', PAGE);
      await hubLink.click();
      await expect(page).toHaveURL(PAGE);
      await expect(page.getByTestId('practitioner-guide')).toBeVisible();
    });
  });
}

test('follows the language switch on the same page', async ({ page }) => {
  await page.goto(`${PAGE}#discomfort`);
  const care = practitionerGuide.find((s) => s.id === 'discomfort')!;
  await expect(page.locator('#discomfort-title')).toHaveText(care.title.en!);
  await expect(page.locator('#handbook-title')).toHaveText('More from the Handbook');

  await switchLanguage(page, 'en', 'bg');
  await expect(page.locator('#discomfort-title')).toHaveText(care.title.bg);
  await expect(page.locator('#handbook-title')).toHaveText('Подробно от наръчника');
  await expect(page.getByTestId('guide-emergency')).toContainText(care.warning!.text.bg);
  await expect(page).toHaveURL(new RegExp(`${PAGE}`));

  await switchLanguage(page, 'bg', 'en');
  await expect(page.locator('#discomfort-title')).toHaveText(care.title.en!);
  await expect(page.getByTestId('guide-emergency')).toContainText(care.warning!.text.en!);
});

test.describe('practitioner\'s guide layout', () => {
  async function cardBoxes(page: Page) {
    const cards = page.getByTestId('guide-cards').getByRole('listitem');
    await expect(cards).toHaveCount(8);
    return Promise.all((await cards.all()).map((card) => card.boundingBox()));
  }

  test('care cards sit in two columns on a desktop screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PAGE);
    const boxes = await cardBoxes(page);
    // Pairs share a row; the two columns start at different x.
    expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2);
    expect(boxes[1]!.x).toBeGreaterThan(boxes[0]!.x + boxes[0]!.width - 1);
    expect(new Set(boxes.map((b) => Math.round(b!.x))).size).toBe(2);
  });

  test('care cards stack in one column on a phone, with no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(PAGE);
    const boxes = await cardBoxes(page);
    expect(new Set(boxes.map((b) => Math.round(b!.x))).size).toBe(1);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.y).toBeGreaterThan(boxes[i - 1]!.y + boxes[i - 1]!.height - 1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.getByTestId('guide-emergency').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('guide-emergency')).toBeVisible();
  });
});
