import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/base';

// The help chat (components/support/SupportChat): a small window that answers
// from the fixed FAQ in the browser. It only renders with
// NEXT_PUBLIC_FEATURE_SUPPORT_CHAT=true, which is off by default, so the spec
// skips unless the server under test was started with the flag on.
test.skip(process.env.NEXT_PUBLIC_FEATURE_SUPPORT_CHAT !== 'true', 'support chat feature flag is off');

const launcher = (page: Page) => page.getByRole('button', { name: /Open the help assistant|Отвори асистента за помощ/ });
const dialog = (page: Page) => page.getByRole('dialog', { name: /^(Ted|Тед)$/ });
const log = (page: Page) => dialog(page).getByRole('log');
const input = (page: Page) => dialog(page).getByRole('textbox');
const sendButton = (page: Page) => dialog(page).getByRole('button', { name: /^(Send|Изпрати)$/ });
// Direct children of the log: the welcome bubble, then user/bot bubbles.
const bubbles = (page: Page) => log(page).locator(':scope > p, :scope > div:not(:empty)');
const lastReply = (page: Page) => log(page).locator(':scope > div:not(:empty)').last();

async function openChat(page: Page) {
  await page.goto('/');
  await launcher(page).click();
  await expect(dialog(page)).toBeVisible();
}

async function ask(page: Page, question: string) {
  await input(page).fill(question);
  await input(page).press('Enter');
}

test.describe('support chat', () => {
  test('opens with a welcome message and closes with × or Escape, returning focus', async ({ page }) => {
    await openChat(page);
    await expect(log(page).locator(':scope > p').first()).toHaveText('Hi! I’m Ted, the Kuko Way virtual assistant. How can I help?');
    await expect(input(page)).toBeFocused();
    // The "online" dot next to the name, with its status for screen readers;
    // the dialog's own name stays just "Ted" (see `dialog`).
    await expect(dialog(page).getByText('Online', { exact: true })).toHaveCount(1);

    // Ted's portrait in the header, served through next/image and loaded.
    const avatar = dialog(page).locator('img[src*="tedd-avatar"]');
    await expect(avatar).toBeVisible();
    // The first request makes next/image optimize the original, so wait.
    await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(launcher(page)).toBeFocused();

    await launcher(page).click();
    await dialog(page).getByRole('button', { name: 'Close the help assistant' }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(launcher(page)).toBeFocused();
  });

  test('sends with Enter and with the button, and ignores empty messages', async ({ page }) => {
    await openChat(page);
    const before = await bubbles(page).count();

    await expect(sendButton(page)).toBeDisabled();
    await input(page).press('Enter');
    await input(page).fill('   ');
    await expect(sendButton(page)).toBeDisabled();
    await input(page).press('Enter');
    await expect(bubbles(page)).toHaveCount(before);

    await ask(page, 'Where are the videos?');
    await expect(bubbles(page)).toHaveCount(before + 2);
    await expect(input(page)).toHaveValue('');
    await expect(lastReply(page)).toContainText('Free Videos');

    await input(page).fill('Who are you?');
    await sendButton(page).click();
    await expect(bubbles(page)).toHaveCount(before + 4);
    await expect(lastReply(page)).toContainText('virtual assistant');
  });

  test('shows visitor messages on the right and replies on the left', async ({ page }) => {
    await openChat(page);
    await ask(page, 'Hi');
    const area = (await log(page).boundingBox())!;
    const user = (await log(page).locator(':scope > p').last().boundingBox())!;
    const bot = (await lastReply(page).boundingBox())!;
    const welcome = (await log(page).locator(':scope > p').first().boundingBox())!;
    // Right-aligned: ends at the log's right padding; left-aligned: starts at its left padding.
    expect(area.x + area.width - (user.x + user.width)).toBeLessThan(24);
    expect(user.x - area.x).toBeGreaterThan(24);
    expect(bot.x - area.x).toBeLessThan(24);
    expect(welcome.x - area.x).toBeLessThan(24);
  });

  test('tells programs and practices apart', async ({ page }) => {
    await openChat(page);
    await ask(page, 'Where can I find programs?');
    await expect(lastReply(page)).toContainText('Programs section');
    await ask(page, 'Where can I find practices?');
    await expect(lastReply(page)).toContainText('Practice section');
  });

  test('is transparent about questions it does not understand', async ({ page }) => {
    await openChat(page);
    await ask(page, 'What is the weather tomorrow?');
    await expect(lastReply(page)).toContainText('not sure I understood');
  });

  // Regression: "история" used to send this to Journey („Път“). It now gets
  // the handbook's story of KUKO WAY.
  test('does not mistake the history of KUKO WAY for the visitor’s Journey', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Кажи ми за историята на Kuko Way');
    await expect(lastReply(page)).toContainText('Garry Lineham');
    await expect(lastReply(page)).not.toContainText('„Път“ показва');
    await expect(lastReply(page).locator('a[href="/journey"]')).toHaveCount(0);
    await expect(lastReply(page).getByRole('link', { name: 'Прочети „Какво е KUKO WAY?“' })).toHaveAttribute(
      'href',
      '/practices/start-here/kakvo-e-kuko-way',
    );

    // The visitor's own history still leads to Journey.
    await ask(page, 'Къде е историята ми?');
    await expect(lastReply(page)).toContainText('„Път“ показва напредъка ти');
    await expect(lastReply(page).getByRole('link', { name: 'Виж „Път“' })).toHaveAttribute('href', '/journey');
  });

  test('explains what KUKO WAY is, in both languages, and follows a language switch', async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openChat(page);
    await ask(page, 'Tell me about Kuko Way');
    await expect(lastReply(page)).toContainText('KUKO WAY is an approach and community');
    await expect(lastReply(page).getByRole('link', { name: 'Read “What Is KUKO WAY?”' })).toHaveAttribute(
      'href',
      '/practices/start-here/kakvo-e-kuko-way',
    );

    // Switching the site to Bulgarian re-displays the same answer in Bulgarian.
    await page.getByRole('button', { name: /Language: EN/ }).click();
    await page.getByRole('option', { name: 'BG' }).click();
    await expect(lastReply(page)).toContainText('KUKO WAY е подход и общност');

    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Какво е KUKO WAY?');
    await expect(lastReply(page)).toContainText('KUKO WAY е подход и общност');
    await expect(lastReply(page).getByRole('link', { name: 'Нашите убеждения' })).toHaveAttribute('href', '/practices/start-here/nashite-ubezhdeniya');
  });

  // Documentation search (modules/support/retrieval.ts): when the FAQ has no
  // answer, a quoted passage from the approved content, with its page.
  test('quotes the approved documentation, with its page, in both languages', async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openChat(page);
    await ask(page, 'How do I do the Palate Swipe?');
    await expect(lastReply(page).locator('p').first()).toHaveText('Palate Swipe');
    await expect(lastReply(page)).toContainText('Stand with your feet shoulder-width apart.');
    await expect(lastReply(page)).not.toContainText('From “');
    await expect(lastReply(page).getByRole('link', { name: 'Read “Palate Swipe”' })).toHaveAttribute('href', '/practices/plazgane-po-nebtseto');

    // The quoted passage follows a language switch.
    await page.getByRole('button', { name: /Language: EN/ }).click();
    await page.getByRole('option', { name: 'BG' }).click();
    await expect(lastReply(page).locator('p').first()).toHaveText('Плъзгане по небцето');
    // Quoted exactly as approved, marked with its source.
    await expect(lastReply(page)).toContainText('Застанете с крака на ширината на раменете.');
    await expect(lastReply(page).locator('blockquote footer').first()).toHaveText('— Страницата „Плъзгане по небцето“');

    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Какво е фасция?');
    await expect(lastReply(page).locator('p').first()).toHaveText('Какво е фасция?');
    await expect(lastReply(page)).toContainText('Определението за фасция продължава да се развива');
    await expect(lastReply(page).getByRole('link', { name: 'Прочети „Какво е фасция?“' })).toHaveAttribute('href', '/learn/kakvo-e-fastsiya');

    // A health claim gets the medical disclaimer, not a quoted benefit.
    await ask(page, 'Лекува ли болки в гърба?');
    await expect(lastReply(page)).toContainText('не замества медицинска диагноза');

    // Still nothing reliable: the usual fallback.
    await ask(page, 'Какво е времето утре?');
    await expect(lastReply(page)).toContainText('Не съм сигурен, че разбрах');
  });

  test('gives the 112 guidance and quotes the practitioner’s guide, with its section, in both languages', async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openChat(page);
    await ask(page, 'When should I call 112?');
    await expect(lastReply(page)).toContainText('seek emergency medical help (112)');
    const care = lastReply(page).getByRole('link', { name: 'What to do if you experience discomfort' });
    await expect(care).toHaveAttribute('href', '/practices/start-here/kakvo-da-ochakvate#discomfort');

    await ask(page, 'What are thought patterns?');
    await expect(lastReply(page).locator('p').first()).toHaveText('Recognizing Thought Patterns');
    await expect(lastReply(page)).toContainText('When emotions run high');
    await expect(lastReply(page).getByRole('link', { name: 'Read “Recognizing Thought Patterns”' })).toHaveAttribute(
      'href',
      '/practices/start-here/kakvo-da-ochakvate#mental',
    );

    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Какво да направя, ако усетя дискомфорт?');
    await expect(lastReply(page).locator('p').first()).toHaveText('Какво да направиш, ако усетиш дискомфорт');
    // What to do right away, and the emergency note; the full care list is on the linked page.
    await expect(lastReply(page)).toContainText('Веднага:');
    await expect(lastReply(page)).toContainText('Почивка – Прекрати практиката, седни или легни удобно');
    await expect(lastReply(page)).toContainText('(112)');
    await expect(lastReply(page).getByRole('link', { name: 'Прочети „Какво да направиш, ако усетиш дискомфорт“' })).toHaveAttribute(
      'href',
      '/practices/start-here/kakvo-da-ochakvate#discomfort',
    );
    await ask(page, 'Кога да потърся спешна помощ?');
    await expect(lastReply(page)).toContainText('потърси спешна медицинска помощ (112)');
    await lastReply(page).getByRole('link', { name: 'Какво да направиш, ако усетиш дискомфорт' }).click();
    await expect(page).toHaveURL(`${baseURL}/practices/start-here/kakvo-da-ochakvate#discomfort`);
  });

  // The mandatory acceptance question, in seven sentences: the sequence first
  // (Start Here → Body Scan #1 → the next practices), what to do now, then
  // and later, and the guide's rule — with each page as a link.
  test('answers the beginner question with the sequence, in both languages', async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openChat(page);
    await ask(page, 'I’m a complete beginner. Where should I start with KUKO WAY, and what should I actually do first?');
    const reply = lastReply(page);
    await expect(reply.locator('p').first()).toHaveText(
      'Begin with Start Here, then do your first practice – “Body Scan #1” – and only after that move on to the next practices.',
    );
    const steps = reply.locator('ol').first().locator('li');
    await expect(steps).toHaveCount(3);
    await expect(steps.nth(0)).toHaveText('Now: read Start Here – 6 short steps with the basics.');
    await expect(steps.nth(1)).toHaveText('Then: do your first practice, “Body Scan #1”.');
    await expect(steps.nth(2)).toContainText('“Palate Swipe”, “Totally Twisted” and “Antigravity”');
    await expect(reply).toContainText('If you experience pain, nausea, dizziness or unusual sweating, stop the practice.');
    await expect(reply.locator('blockquote footer', { hasText: 'Practitioner’s guide' }).first()).toBeVisible();
    await expect(reply.getByRole('link', { name: 'Open “Start Here”' })).toHaveAttribute('href', '/practices/start-here');
    await expect(reply.getByRole('link', { name: 'Open “Body Scan #1”' })).toHaveAttribute('href', '/practices/body-scan-1');

    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Напълно начинаещ съм. Откъде да започна с KUKO WAY и какво точно трябва да направя първо?');
    const bg = lastReply(page);
    await expect(bg.locator('p').first()).toHaveText(
      'Започни от „Започни тук“, после направи първата практика – „Сканиране на тялото #1“, и чак след това продължи със следващите практики.',
    );
    await expect(bg.locator('ol').first().locator('li')).toHaveCount(3);
    await expect(bg).toContainText('Сега: прочети „Започни тук“ – 6 кратки стъпки с основите.');
    // The guide's approved wording, quoted and attributed.
    await expect(bg).toContainText('При болка, гадене, замайване или необичайно изпотяване прекрати практиката.');
    await expect(bg.locator('blockquote footer', { hasText: 'Ръководство за практикуващи' }).first()).toBeVisible();
    await expect(bg.getByRole('link', { name: 'Отвори „Започни тук“' })).toHaveAttribute('href', '/practices/start-here');
    await expect(bg.getByRole('link', { name: 'Отвори „Сканиране на тялото #1“' })).toHaveAttribute('href', '/practices/body-scan-1');
  });

  // The conversation from manual testing: what you may feel in general, then
  // emotionally, physically and mentally — each from the practitioner's guide.
  test('answers what you may feel — in general, emotionally, physically, mentally — in one conversation', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Напълно начинаещ съм. Откъде да започна с KUKO WAY?');
    await expect(lastReply(page).getByRole('link', { name: 'Отвори „Започни тук“' })).toBeVisible();
    await ask(page, 'А какво точно мога да усетя по време на първите практики?');
    await expect(lastReply(page)).toContainText('С включването на практиките в ежедневието е възможно да забележиш промени');
    await expect(lastReply(page)).toContainText('Какво може да се промени в мислите ти');
    await expect(lastReply(page)).not.toContainText('Започни от „Започни тук“');
    await ask(page, 'А нормално ли е да изпитвам тъга или да се разплача?');
    await expect(lastReply(page)).toContainText('По време на практика е възможно да се появят радост, тъга, раздразнение, сълзи или спомени.');
    await ask(page, 'А какво мога да усетя физически?');
    await expect(lastReply(page).locator('p').first()).toHaveText('Какво може да усетиш в тялото си');
    await expect(lastReply(page)).toContainText('Възможни са усещания за топлина или хлад');
    await expect(lastReply(page)).toContainText('При болка, гадене, замайване или необичайно изпотяване прекрати практиката.');
    await expect(lastReply(page).locator('blockquote footer', { hasText: 'Ръководство за практикуващи' }).first()).toBeVisible();
    await ask(page, 'А психически какво мога да преживея?');
    await expect(lastReply(page).locator('p').first()).toHaveText('Какво може да се промени в мислите ти');
  });

  test('answers what to expect with the practitioner’s guide, not the beginner path', async ({ page }) => {
    await openChat(page);
    await ask(page, 'What should I expect during my first practices?');
    const reply = lastReply(page);
    await expect(reply).toContainText('If you experience pain, nausea, dizziness or unusual sweating, stop the practice.');
    await expect(reply).not.toContainText('Begin with Start Here');
    await expect(reply.locator('blockquote footer', { hasText: 'Practitioner’s guide' }).first()).toBeVisible();
  });

  test('follows up on the practice being discussed', async ({ page }) => {
    await openChat(page);
    await ask(page, 'Tell me about Antigravity');
    await expect(lastReply(page).locator('p').first()).toHaveText('Antigravity');
    await ask(page, 'How do I do it?');
    await expect(lastReply(page)).toContainText('Stand with your feet shoulder-width apart.');
    await expect(lastReply(page).getByRole('link', { name: 'Read “Antigravity”' })).toHaveAttribute('href', '/practices/antigravitatsiya');
  });

  test('answers in the language of the question', async ({ page }) => {
    await openChat(page);
    await ask(page, 'Какво е фасция?');
    await expect(lastReply(page)).toContainText('Определението за фасция продължава да се развива');
    await expect(lastReply(page)).toHaveAttribute('lang', 'bg');
  });

  test('leads safety answers with the practitioner’s guide, without repeating it', async ({ page }) => {
    await openChat(page);
    await ask(page, 'I feel nauseous during the practice, what should I do?');
    const reply = lastReply(page);
    // The guide's instruction is the answer, then what to do right away, and 112.
    await expect(reply.locator('p').first()).toHaveText(
      'If you experience pain, nausea, dizziness or unusual sweating, stop the practice. If the symptoms persist or get worse, seek medical evaluation.',
    );
    await expect(reply).toContainText('Right away:');
    await expect(reply).toContainText('Rest – Stop the practice, sit or lie down comfortably');
    // Seven sentences at most: the rest of the care list is on the linked page.
    await expect(reply.locator('a[href="/practices/start-here/kakvo-da-ochakvate#discomfort"]')).toBeVisible();
    // Said once: the handbook's "If you feel nausea, stop the practice." adds nothing new.
    await expect(reply).not.toContainText('If you feel nausea, stop the practice.');
    await expect(reply).toContainText('(112)');
  });

  test('says honestly when the site has no answer', async ({ page }) => {
    await openChat(page);
    await ask(page, 'Do you have a mobile app?');
    await expect(lastReply(page)).toContainText('not sure I understood');
  });

  // "live" is not "liver": live activities get Member Meetings, a bare "live"
  // a short question back, "Where do you live?" the honest reply.
  test('tells live activities, a bare "live" and the Liver practice apart', async ({ page }) => {
    await openChat(page);
    await ask(page, 'Do u offer live online classes?');
    await expect(lastReply(page).getByRole('link', { name: 'Open “Member Meetings”' })).toHaveAttribute('href', '/community/meetings');
    await ask(page, 'Is it live?');
    await expect(lastReply(page)).toContainText('What do you mean by “live”');
    await expect(lastReply(page).getByRole('link')).toHaveCount(0);
    await ask(page, 'Where do you live?');
    await expect(lastReply(page)).toContainText('not sure I understood');
    await ask(page, 'Tell me about the liver');
    await expect(lastReply(page).getByRole('link', { name: 'Read “Gallbladder and Liver”' })).toHaveAttribute('href', '/practices/zhlachen-mehur-i-cheren-drob');
  });

  test('uses readable, relative internal links', async ({ page, baseURL }) => {
    await openChat(page);
    await ask(page, 'Where can I find practices?');
    const link = lastReply(page).getByRole('link', { name: 'See the practices' });
    await expect(link).toHaveAttribute('href', '/practices');
    const texts = await lastReply(page).getByRole('link').allInnerTexts();
    for (const text of texts) expect(text).not.toMatch(/https?:|localhost|\//);
    await expect(lastReply(page)).not.toContainText('localhost');
    await link.click();
    await expect(page).toHaveURL(`${baseURL}/practices`);
  });

  test('answers in Bulgarian', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await expect(log(page).locator(':scope > p').first()).toHaveText('Здравей! Аз съм Тед, виртуалният асистент на Kuko Way. С какво мога да помогна?');
    await ask(page, 'Къде мога да намеря програми');
    await expect(lastReply(page)).toContainText('„Програми“');
    await expect(lastReply(page).getByRole('link', { name: 'Виж програмите' })).toHaveAttribute('href', '/practices/programs');
    await ask(page, 'Кой си ти?');
    await expect(lastReply(page)).toContainText('виртуалният помощник');
    // Personal questions about the assistant get a real answer, not the fallback.
    await ask(page, 'На колко си години?');
    await expect(lastReply(page)).toContainText('Нямам възраст като човек');
    await expect(lastReply(page)).not.toContainText('Не съм сигурен, че разбрах');
  });

  test('answers personal questions about the assistant honestly', async ({ page }) => {
    await openChat(page);
    await ask(page, 'How old are you?');
    await expect(lastReply(page)).toContainText('don’t have an age');
    await ask(page, 'Are you human?');
    await expect(lastReply(page)).toContainText('not a human');
    await ask(page, 'Do you know everything?');
    await expect(lastReply(page)).toContainText('don’t know everything');
    await ask(page, 'What is the capital of France?');
    await expect(lastReply(page)).toContainText('not sure I understood');
  });

  test('links only “Lone Coder” in the creator answer, as a safe external link', async ({ page, context, baseURL }) => {
    for (const [locale, question, sentence] of [
      ['en', 'Who created you?', 'developed by Lone Coder'],
      ['bg', 'Кой те създаде?', 'разработен лично от Lone Coder'],
    ] as const) {
      await context.addCookies([{ name: 'ptd_locale', value: locale, url: baseURL! }]);
      await openChat(page);
      await ask(page, question);
      const reply = lastReply(page);
      await expect(reply).toContainText(sentence);
      const links = reply.getByRole('link');
      await expect(links).toHaveCount(1);
      const link = links.first();
      await expect(link).toHaveText('Lone Coder');
      await expect(link).toHaveAttribute('href', 'https://lonecoder.nsh.one/');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      // Keyboard reachable from the conversation.
      await link.focus();
      await expect(link).toBeFocused();
    }
  });

  test('re-displays the whole conversation when the site language changes, and restores it', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    // Tall enough that the open chat doesn't overlap the language dropdown
    // (at 720px it does: the chat sits above the top bar's stacking layer).
    await page.setViewportSize({ width: 1280, height: 900 });
    await openChat(page);
    await ask(page, 'Кой си ти');
    await ask(page, 'Къде мога да намеря програми');
    await ask(page, 'Кой те създаде?');
    await ask(page, 'абв гдеж');
    const userBubbles = log(page).locator(':scope > p:not(:first-child)');
    const replies = log(page).locator(':scope > div:not(:empty)');
    // Unmatched questions are also looked up in the documentation, which
    // answers a moment later; count once every reply is in.
    await expect(replies).toHaveCount(4);
    const count = await bubbles(page).count();

    const switchTo = async (current: RegExp, option: string) => {
      await page.getByRole('button', { name: current }).click();
      await page.getByRole('option', { name: option }).click();
    };

    // BG → EN: recognised questions and every reply read in English.
    await switchTo(/Език: БГ/, 'EN');
    await expect(log(page)).toContainText('I’m Ted, the Kuko Way virtual assistant');
    await expect(userBubbles.nth(0)).toHaveText('Who are you?');
    await expect(userBubbles.nth(0)).toHaveAttribute('lang', 'en');
    await expect(userBubbles.nth(1)).toHaveText('Where can I find the programs?');
    await expect(userBubbles.nth(2)).toHaveText('Who created you?');
    // Unrecognised text can't be translated: it stays as written, marked as Bulgarian.
    await expect(userBubbles.nth(3)).toHaveText('абв гдеж');
    await expect(userBubbles.nth(3)).toHaveAttribute('lang', 'bg');
    await expect(replies.nth(0)).toContainText('virtual assistant');
    await expect(replies.nth(1)).toContainText('Programs section');
    await expect(replies.nth(3)).toContainText('not sure I understood');
    // The creator link survives the switch unchanged.
    const lone = replies.nth(2).getByRole('link', { name: 'Lone Coder' });
    await expect(lone).toHaveAttribute('href', 'https://lonecoder.nsh.one/');
    await expect(lone).toHaveAttribute('target', '_blank');
    await expect(lone).toHaveAttribute('rel', 'noopener noreferrer');
    // No messages were added or re-sent.
    await expect(bubbles(page)).toHaveCount(count);

    // EN → BG: the visitor's own words come back exactly.
    // In the English UI the Bulgarian option is labelled "BG".
    await switchTo(/Language: EN/, 'BG');
    await expect(log(page)).toContainText('Аз съм Тед, виртуалният асистент на Kuko Way');
    await expect(userBubbles.nth(0)).toHaveText('Кой си ти');
    await expect(userBubbles.nth(1)).toHaveText('Къде мога да намеря програми');
    await expect(userBubbles.nth(2)).toHaveText('Кой те създаде?');
    await expect(userBubbles.nth(3)).toHaveText('абв гдеж');
    await expect(replies.nth(1)).toContainText('„Програми“');
    await expect(replies.nth(2).getByRole('link', { name: 'Lone Coder' })).toHaveCount(1);
    await expect(bubbles(page)).toHaveCount(count);
  });

  // The site shows no program price (pricing.spec.ts checks the Programs page
  // and the program overview), so Ted names no amounts either: it says the
  // prices aren't published and points to the Programs page.
  test('answers program price questions without quoting a price, with a relative Programs link', async ({ page, context, baseURL }) => {
    const NO_AMOUNT = /€|\d+\s?(eur|bgn|лв)/i;
    await openChat(page);
    await ask(page, 'Any prices available?');
    const reply = lastReply(page);
    await expect(reply).toContainText('The Reset Program prices aren’t published on the site yet, so I can’t list them.');
    await expect(reply).not.toContainText(NO_AMOUNT);
    await expect(reply).not.toContainText('confirmed pricing');
    const link = reply.getByRole('link', { name: 'See the programs' });
    await expect(link).toHaveAttribute('href', '/practices/programs');
    await ask(page, 'How much does the 28-day reset cost?');
    await expect(lastReply(page)).toContainText('aren’t published on the site yet');
    await expect(lastReply(page)).not.toContainText(NO_AMOUNT);
    await ask(page, 'Where can I find programs?');
    await expect(lastReply(page)).toContainText('Programs section');

    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Колко струват програмите?');
    await expect(lastReply(page)).toContainText('Цените на програмите за рестарт все още не са публикувани в сайта');
    await expect(lastReply(page)).not.toContainText(NO_AMOUNT);
    await expect(lastReply(page)).not.toContainText('Day Reset');
    await expect(lastReply(page)).not.toContainText('потвърдена');
    await expect(lastReply(page).getByRole('link', { name: 'Виж програмите' })).toHaveAttribute('href', '/practices/programs');

    // The link leads to the Programs page, which shows no price either.
    await lastReply(page).getByRole('link', { name: 'Виж програмите' }).click();
    await expect(page).toHaveURL(/\/practices\/programs$/);
    await expect(page.getByTestId('program-tile-28-days')).toBeVisible();
    await expect(page.getByTestId('price-tag')).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText(NO_AMOUNT);
  });

  test('answers practice-price questions with the honest practice-pricing reply', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'ptd_locale', value: 'bg', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'Къде мога да намеря цени на практиките?');
    const reply = lastReply(page);
    await expect(reply).toContainText('нямам потвърдена информация за цените на практиките');
    await expect(reply).not.toContainText('Практиките са в раздел');
    await expect(reply.getByRole('link', { name: 'Виж практиките' })).toHaveAttribute('href', '/practices');
    await expect(reply.locator('a[href="/practices/library"]')).toHaveCount(0);
    await expect(reply).not.toContainText('€');

    // General practice discovery is unchanged.
    await ask(page, 'Къде мога да намеря практиките?');
    await expect(lastReply(page)).toContainText('Практиките са в раздел');

    await context.addCookies([{ name: 'ptd_locale', value: 'en', url: baseURL! }]);
    await openChat(page);
    await ask(page, 'How much do the practices cost?');
    await expect(lastReply(page)).toContainText('confirmed pricing information for the practices');
    await expect(lastReply(page).getByRole('link', { name: 'See the practices' })).toHaveAttribute('href', '/practices');
  });

  test('has no accessibility violations in the open chat', async ({ page }) => {
    await openChat(page);
    await ask(page, 'Where can I find practices?');
    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    expect(results.violations).toEqual([]);
    // Keyboard: from the input, Tab reaches Send once there is text.
    await input(page).fill('help');
    await input(page).focus();
    await page.keyboard.press('Tab');
    await expect(sendButton(page)).toBeFocused();
  });
});

test.describe('support chat on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('fits below the top bar with the input visible', async ({ page }) => {
    await openChat(page);
    for (let i = 0; i < 6; i++) await ask(page, 'Where can I find practices?');
    const box = (await dialog(page).boundingBox())!;
    const header = (await page.locator('header').first().boundingBox())!;
    const field = (await input(page).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(box.y + box.height).toBeLessThanOrEqual(740);
    expect(field.y + field.height).toBeLessThanOrEqual(box.y + box.height);
    await expect(input(page)).toBeInViewport();
  });

  test('stays above an on-screen keyboard', async ({ page }) => {
    // Playwright can't open a real keyboard; this stands in for the browser's
    // visualViewport shrinking the way it does when one opens.
    await page.addInitScript(() => {
      const fake = Object.assign(new EventTarget(), {
        height: window.innerHeight,
        width: window.innerWidth,
        offsetTop: 0,
        offsetLeft: 0,
        pageTop: 0,
        pageLeft: 0,
        scale: 1,
      });
      Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake });
      (window as unknown as { openKeyboard: (h: number) => void }).openKeyboard = (h) => {
        fake.height = window.innerHeight - h;
        fake.dispatchEvent(new Event('resize'));
      };
    });
    await openChat(page);
    await page.evaluate(() => (window as unknown as { openKeyboard: (h: number) => void }).openKeyboard(300));
    const visibleBottom = 740 - 300;
    await expect
      .poll(async () => {
        const field = (await input(page).boundingBox())!;
        return field.y + field.height;
      })
      .toBeLessThanOrEqual(visibleBottom);
    const box = (await dialog(page).boundingBox())!;
    const header = (await page.locator('header').first().boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);

    await page.evaluate(() => (window as unknown as { openKeyboard: (h: number) => void }).openKeyboard(0));
    await expect.poll(async () => (await dialog(page).boundingBox())!.y + (await dialog(page).boundingBox())!.height).toBeGreaterThan(visibleBottom);
  });
});
