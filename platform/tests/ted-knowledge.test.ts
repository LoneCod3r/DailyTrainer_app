import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, it, expect } from 'vitest';
import { getAllPractices, getHandbookSections, getPractitionerGuide } from '@/modules/kuko-way/service';
import { localize } from '@/modules/kuko-way/types';
import { CONTENT_MODULES, INVENTORY } from '@/modules/support/ted/inventory';
import { CHUNKS, AUTHORITY } from '@/modules/support/ted/knowledge';
import { detectLanguage } from '@/modules/support/ted/text';
import { formalForms } from './ted-eval/register';
import { startHereSummaries } from '@/modules/kuko-way/content/start-here-summaries';
import { START_HERE_SECTION_IDS } from '@/modules/kuko-way/handbook';
import { answerQuestion, type TedContext } from '@/modules/support/retrieval';
import { MAX_SENTENCES, answerSentences, sentenceCount, type DocAnswer } from '@/modules/support/ted/compose';

// Ted's knowledge base and behaviour beyond single answers: the coverage
// matrix against the real site, source authority, follow-ups, the question's
// language, and the free/private guarantee.

const ROOT = join(__dirname, '..');

function pageRoutes(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...pageRoutes(p));
    else if (name === 'page.tsx') out.push(p);
  }
  return out;
}

const toRoute = (file: string, group: string) => {
  const rel = relative(join(ROOT, 'app', group), file).split(sep).slice(0, -1).join('/');
  return `/${rel}`.replace(/\/$/, '') || '/';
};

describe('coverage matrix', () => {
  it('lists every public route of the site, with how Ted covers it', () => {
    const routes = [
      ...pageRoutes(join(ROOT, 'app', '(app)')).map((f) => toRoute(f, '(app)')),
      ...pageRoutes(join(ROOT, 'app', '(auth)')).map((f) => toRoute(f, '(auth)')),
    ];
    const listed = new Set(INVENTORY.map((r) => r.route));
    expect(routes.filter((r) => !listed.has(r))).toEqual([]);
    for (const row of INVENTORY) {
      if (row.coverage === 'excluded') expect(row.note, row.route).toBeTruthy();
      if (row.coverage === 'faq' || row.coverage === 'both') expect(row.faq?.length, row.route).toBeGreaterThan(0);
    }
  });

  it('accounts for every content module', () => {
    const files = readdirSync(join(ROOT, 'modules', 'kuko-way', 'content')).filter((f) => f.endsWith('.ts'));
    expect(files.sort()).toEqual(CONTENT_MODULES.map((m) => m.file).sort());
  });

  it('indexes every practice part, chapter paragraph and guide item', () => {
    const texts = new Set(CHUNKS.flatMap((c) => [c.text.bg, c.text.en]));
    const inSome = (t: string) => texts.has(t) || [...texts].some((x) => x.includes(t));
    for (const p of getAllPractices()) {
      for (const part of [...(p.intro ?? []), ...(p.benefits ?? []), ...(p.safetyNote ? [p.safetyNote] : []), ...(p.instructions ?? []).flatMap((g) => g.steps)]) {
        for (const lang of ['bg', 'en'] as const) expect(inSome(localize(part, lang).value), `${p.id}: ${localize(part, lang).value}`).toBe(true);
      }
    }
    for (const s of getHandbookSections()) {
      for (const para of [...(s.paragraphs ?? []), ...(s.subsections ?? []).flatMap((x) => x.paragraphs)]) {
        for (const lang of ['bg', 'en'] as const) expect(inSome(localize(para, lang).value), s.id).toBe(true);
      }
    }
    for (const s of getPractitionerGuide()) {
      for (const item of [...(s.paragraphs ?? []), ...(s.topics ?? []).map((t) => t.text), ...(s.cards ?? []).map((c) => c.text)]) {
        for (const lang of ['bg', 'en'] as const) expect(inSome(localize(item, lang).value), s.id).toBe(true);
      }
    }
  });

  it('ranks the practitioner’s guide above the handbook', () => {
    expect(AUTHORITY.guide).toBeGreaterThan(AUTHORITY.handbook);
    for (const c of CHUNKS.filter((x) => x.kind === 'guide')) expect(c.authority).toBe(AUTHORITY.guide);
  });
});

// ---------------------------------------------------------------------------
// Seven sentences at most, with the answer first and safety kept.

const SIGNALS = (lang: 'bg' | 'en') => localize(getPractitionerGuide().find((s) => s.id === 'physical')!.topics![3].text, lang).value;
const WARNING = (lang: 'bg' | 'en') => localize(getPractitionerGuide().find((s) => s.warning)!.warning!.text, lang).value;
function textOf(doc: DocAnswer, lang: 'bg' | 'en'): string {
  return [doc.text[lang], ...doc.blocks.flatMap((b) => [b.title?.[lang] ?? '', ...(b.kind === 'list' ? b.items.map((i) => i[lang]) : [b.text[lang]])])].join('\n');
}

describe('the beginner acceptance question', () => {
  it.each([
    ['en', 'I’m a complete beginner. Where should I start with KUKO WAY, and what should I actually do first?'],
    ['bg', 'Напълно начинаещ съм. Откъде да започна с KUKO WAY и какво точно трябва да направя първо?'],
  ] as const)('%s: summarises the sequence — Start Here, then Body Scan #1, then the next practices — in seven sentences', (lang, question) => {
    const a = answerQuestion(question);
    // One answer, not the FAQ's route summary followed by the same route again.
    expect(a.entry).toBeNull();
    expect(a.doc?.passageId).toBe('beginner');
    const doc = a.doc!;
    const text = textOf(doc, lang);
    const scan = getAllPractices().find((p) => p.slug === 'body-scan-1')!;
    const startHere = lang === 'bg' ? 'Започни тук' : 'Start Here';
    // The first sentence answers: Start Here, then Body Scan #1.
    expect(doc.text[lang].indexOf(startHere)).toBeGreaterThanOrEqual(0);
    expect(doc.text[lang].indexOf(startHere)).toBeLessThan(doc.text[lang].indexOf(localize(scan.title, lang).value));
    // Concise: a summary, not the six chapters, the seven steps and every maneuver.
    expect(answerSentences(doc)).toBeLessThanOrEqual(MAX_SENTENCES);
    for (const id of START_HERE_SECTION_IDS) expect(text).not.toContain(localize(startHereSummaries[id], lang).value);
    expect(scan.instructions![0].steps.filter((s) => text.includes(localize(s, lang).value))).toEqual([]);
    // In order (after the first sentence): Start Here, Body Scan #1, the first maneuvers, the guide's rule.
    const from = doc.text[lang].length;
    const order = [startHere, localize(scan.title, lang).value, lang === 'bg' ? 'Плъзгане по небцето' : 'Palate Swipe', SIGNALS(lang)].map((s) => text.indexOf(s, from));
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    // The safety rule is quoted from the guide; Ted's own words are in "ти".
    const note = doc.blocks.find((b) => b.kind === 'note' && b.tone === 'safety')!;
    expect(note.quote?.en).toBe('Practitioner’s guide');
    if (lang === 'bg') expect(formalForms([doc.text.bg, ...doc.blocks.flatMap((b) => (b.kind === 'list' && !b.quote ? b.items.map((i) => i.bg) : []))].join(' '))).toEqual([]);
    expect(text).not.toMatch(/From “|От „/);
    expect(doc.links[0].href).toBe('/practices/start-here');
    expect(doc.links.map((l) => l.href)).toEqual(expect.arrayContaining(['/practices/body-scan-1', '/practices/plazgane-po-nebtseto']));
  });
});

describe('seven sentences at most', () => {
  const questions = [
    'What is Body Scan #1?',
    'How do I do the Totally Twisted?',
    'How do I do the Organ Reset?',
    'What are the benefits of Swinger?',
    'Is Antigravity safe?',
    'What is fascia?',
    'What practices are there?',
    'What videos are there?',
    'What should I do after a practice?',
    'Can I practise seated?',
    'What is the difference between Pullover and Swinger?',
    'My neck is stiff, what can help?',
    'Какво е Сканиране на тялото #1?',
    'Как се прави Пълно усукване?',
    'Как се прави Рестарт на органите?',
    'Какви са ползите от Суингър?',
    'Безопасна ли е Антигравитация?',
    'Какво е фасция?',
    'Какви практики има?',
    'Какво да правя след практиката?',
    'Мога ли да практикувам седнал?',
  ];
  it.each(questions)('%s', (question) => {
    const a = answerQuestion(question);
    expect(a.doc ?? a.entry, question).toBeTruthy();
    if (a.doc) expect(answerSentences(a.doc, a.entry?.answer ?? null)).toBeLessThanOrEqual(MAX_SENTENCES);
  });

  it('a "tell me more" request still stays within seven sentences and links the full page', () => {
    let ctx: TedContext | undefined = answerQuestion('Какво е Пулоувър?').context;
    for (const more of ['Разкажи още', 'Tell me more']) {
      const a = answerQuestion(more, ctx);
      ctx = a.context ?? ctx;
      expect(answerSentences(a.doc!)).toBeLessThanOrEqual(MAX_SENTENCES);
      expect(a.doc!.links.map((l) => l.href)).toContain('/practices/puloover');
    }
  });

  it('a long how-to gives the first steps and says how many more are on the page', () => {
    const doc = answerQuestion('How do I do the Totally Twisted?').doc!;
    const all = getAllPractices().find((p) => p.slug === 'palno-usukvane')!.instructions!.flatMap((g) => g.steps);
    const steps = doc.blocks.find((b) => b.kind === 'list' && b.ordered);
    expect(steps?.kind === 'list' && steps.items[0].en).toBe(localize(all[0], 'en').value);
    expect(all.length).toBeGreaterThan(MAX_SENTENCES);
    expect(textOf(doc, 'en')).toMatch(/\d+ more steps are on the practice page\./);
    expect(doc.link.href).toBe('/practices/palno-usukvane');
  });
});

describe('what to expect', () => {
  it.each([
    ['en', 'What should I expect during my first practices?'],
    ['bg', 'Какво да очаквам по време на първите практики?'],
  ] as const)('%s: %s — answers what to expect, not the beginner path', (lang, question) => {
    const a = answerQuestion(question);
    expect(a.doc?.passageId).toBe('expect');
    const text = textOf(a.doc!, lang);
    const intro = getPractitionerGuide().find((g) => g.id === 'introduction')!;
    expect(a.doc!.text[lang]).toBe(localize(intro.paragraphs![1], lang).value);
    expect(text).toContain(SIGNALS(lang));
    expect(answerSentences(a.doc!)).toBeLessThanOrEqual(MAX_SENTENCES);
  });
});

describe('safety answers keep their safety information', () => {
  it.each([
    ['en', 'It hurts during the maneuver', /pain/i],
    ['bg', 'Боли ме по време на маневрата', /бол/i],
    ['en', 'I feel dizzy', /dizz/i],
    ['bg', 'Вие ми се свят', /замайване/i],
    ['en', 'I feel nauseous', /nause/i],
    ['bg', 'Гади ми се', /гаден/i],
  ] as const)('%s: %s', (lang, question, topic) => {
    const doc = answerQuestion(question).doc!;
    // The practitioner's guide answers first, and names the symptom.
    expect(doc.quote?.en).toBe('Practitioner’s guide');
    expect(doc.text[lang]).toMatch(topic);
    expect(answerSentences(doc)).toBeLessThanOrEqual(MAX_SENTENCES);
    expect(doc.links.map((l) => l.href)).toContain('/practices/start-here/kakvo-da-ochakvate#discomfort');
  });

  it.each([
    ['en', 'I have chest pain and trouble breathing'],
    ['bg', 'Имам болка в гърдите и не мога да дишам'],
  ] as const)('%s emergency: the emergency note (112) is always there', (lang, question) => {
    const doc = answerQuestion(question).doc!;
    expect(textOf(doc, lang)).toContain(WARNING(lang));
    expect(textOf(doc, lang)).toContain('112');
    expect(answerSentences(doc)).toBeLessThanOrEqual(MAX_SENTENCES);
  });

  it('a practice with a safety note keeps it in every kind of answer', () => {
    for (const question of ['What is the Organ Reset?', 'How do I do the Organ Reset?', 'What are the benefits of the Organ Reset?', 'Is the Organ Reset safe?', 'How do I do the Stomach?']) {
      const doc = answerQuestion(question).doc!;
      expect(doc.blocks.some((b) => b.kind === 'note' && b.tone === 'safety'), question).toBe(true);
      expect(answerSentences(doc), question).toBeLessThanOrEqual(MAX_SENTENCES);
    }
  });
});

describe('follow-ups', () => {
  it('answers only the new question, without the introduction again', () => {
    const first = answerQuestion('What is the Palate Swipe?');
    const intro = first.doc!.text.en;
    expect(intro).not.toBe('');
    const next = answerQuestion('And the benefits?', first.context);
    expect(next.doc!.link.href).toBe('/practices/plazgane-po-nebtseto');
    expect(next.doc!.text.en).toBe('');
    expect(textOf(next.doc!, 'en')).not.toContain(intro);
    expect(next.doc!.blocks.some((b) => b.kind === 'list' && !b.ordered && b.quote)).toBe(true);
  });

  it('keeps the context and does not repeat the introduction in Bulgarian', () => {
    const first = answerQuestion('Какво е Пулоувър?');
    const next = answerQuestion('А как се прави?', first.context);
    expect(next.doc!.link.href).toBe('/practices/puloover');
    expect(textOf(next.doc!, 'bg')).not.toContain(first.doc!.text.bg);
    expect(next.doc!.blocks.some((b) => b.kind === 'list' && b.ordered)).toBe(true);
    expect(answerSentences(next.doc!)).toBeLessThanOrEqual(MAX_SENTENCES);
  });
});

describe('practice and comparison answers stay useful and sourced', () => {
  it('a practice overview quotes its page and links it', () => {
    const doc = answerQuestion('What is Antigravity?').doc!;
    expect(doc.quote?.en).toBe('The “Antigravity” page');
    expect(doc.text.en.length).toBeGreaterThan(40);
    expect(doc.link.href).toBe('/practices/antigravitatsiya');
  });

  it('a comparison shows each side, quoted, with both pages', () => {
    const doc = answerQuestion('What is the difference between Pullover and Swinger?').doc!;
    expect(doc.blocks.filter((b) => b.kind === 'text' && b.quote).length).toBeGreaterThanOrEqual(2);
    expect(doc.links.map((l) => l.href)).toEqual(expect.arrayContaining(['/practices/puloover', '/practices/suinger']));
    expect(answerSentences(doc)).toBeLessThanOrEqual(MAX_SENTENCES);
  });
});

describe('unpublished information', () => {
  it.each(['Is there a mobile app?', 'Има ли мобилно приложение?', 'Do you ship to Canada?'])('%s — the honest "I don’t know", not a guess', (question) => {
    const a = answerQuestion(question);
    expect(a.doc).toBeNull();
    expect(a.entry).toBeNull();
  });
});

// "live" is not the start of "liver": questions about live activities get what
// the site publishes about them (Member Meetings, a list Ted can't see), and
// questions about the liver still get the Gallbladder and Liver practice.
describe('live activities vs the Liver practice', () => {
  it.each([
    'Do u offer live online classes?',
    'do u have live classes',
    'Do you offer live online classes?',
    'Are there any live sessions?',
    'Do you organise live events?',
    'Имате ли занимания на живо?',
    'Има ли онлайн класове на живо?',
    'Правите ли събития на живо?',
  ])('%s — the Member Meetings page, honestly', (question) => {
    const a = answerQuestion(question);
    const doc = a.doc!;
    expect(doc.passageId).toBe('page:meetings:0');
    expect(doc.link.href).toBe('/community/meetings');
    expect(doc.entity).not.toMatch(/practice:/);
    expect(doc.links.map((l) => l.href)).not.toContain('/practices/zhlachen-mehur-i-cheren-drob');
    // The page's own line about live sessions, and that Ted can't see the
    // current schedule — no invented classes.
    expect(doc.quote).toBeTruthy();
    expect(doc.blocks.some((b) => b.kind === 'note' && b.tone === 'info')).toBe(true);
    expect(answerSentences(doc, a.entry?.answer ?? null)).toBeLessThanOrEqual(MAX_SENTENCES);
  });

  it.each([
    'What is the Liver practice?',
    'Tell me about the liver',
    'How do I do the Gallbladder and Liver?',
    'Does it help the liver?',
    'Какво е Жлъчен мехур и черен дроб?',
    'Как се прави практиката за черния дроб?',
  ])('%s — still the Gallbladder and Liver practice', (question) => {
    const doc = answerQuestion(question).doc!;
    expect(doc.link.href).toBe('/practices/zhlachen-mehur-i-cheren-drob');
    expect(answerSentences(doc)).toBeLessThanOrEqual(MAX_SENTENCES);
  });

  // "live" on its own: never the Liver practice, never a Member Meetings guess.
  const LIVER = '/practices/zhlachen-mehur-i-cheren-drob';
  const MEETINGS = '/community/meetings';
  const hrefs = (a: ReturnType<typeof answerQuestion>) => [...(a.entry?.links ?? []), ...(a.doc?.links ?? [])].map((l) => l.href);

  it.each(['Where do you live?', 'where do u live', 'Къде живееш?'])('%s — the honest "I don’t know"', (question) => {
    const a = answerQuestion(question);
    expect(a.doc).toBeNull();
    expect(a.entry).toBeNull();
  });

  it.each([
    ['en', 'Is it live?'],
    ['en', 'is it live'],
    ['bg', 'Живо ли е?'],
    ['bg', 'На живо ли е?'],
  ] as const)('%s: %s — a short question back, no guess', (lang, question) => {
    const a = answerQuestion(question);
    expect(a.entry).toBeNull();
    expect(a.doc?.passageId).toBe('clarify');
    expect(a.doc!.text[lang]).toMatch(/\?/);
    expect(hrefs(a)).toEqual([]);
    expect(answerSentences(a.doc!)).toBeLessThanOrEqual(MAX_SENTENCES);
  });

  it.each(['I live alone, can I practise?', 'i live alone can i practice'])('%s — answers whether they can practise, from the published practice guidance', (question) => {
    const a = answerQuestion(question);
    expect(a.entry?.id).toBe('practices');
    expect(a.doc?.passageId ?? '').not.toMatch(/meetings|zhlachen|suggest/);
    expect(hrefs(a)).not.toContain(LIVER);
    expect(hrefs(a)).not.toContain(MEETINGS);
    expect(a.doc).toBeNull();
    expect(sentenceCount(a.entry!.answer!)).toBeLessThanOrEqual(MAX_SENTENCES);
  });

  it.each(['Is it live?', 'Where do you live?', 'I live alone, can I practise?', 'Живо ли е?', 'Къде живееш?', 'Can I watch it live?'])('%s — never the Liver practice or a Member Meetings suggestion', (question) => {
    const a = answerQuestion(question);
    expect(hrefs(a)).not.toContain(LIVER);
    expect(a.doc?.passageId ?? '').not.toMatch(/^suggest:.*meetings|^page:meetings/);
  });
});

describe('conversation', () => {
  const ask = (turns: string[]) => {
    let ctx: TedContext | undefined;
    let last = answerQuestion(turns[0]);
    ctx = last.context;
    for (const t of turns.slice(1)) {
      last = answerQuestion(t, ctx);
      ctx = last.context ?? ctx;
    }
    return last;
  };

  it('follows up on the practice being discussed', () => {
    expect(ask(['Tell me about Antigravity', 'How do I do it?']).doc?.link.href).toBe('/practices/antigravitatsiya');
    expect(ask(['Какво е Пулоувър?', 'А как се прави?']).doc?.link.href).toBe('/practices/puloover');
    const steps = ask(['Tell me about Antigravity', 'How do I do it?']).doc!.blocks.find((b) => b.kind === 'list' && b.ordered);
    expect(steps).toBeDefined();
  });

  it('switches to a new topic when the question names one', () => {
    expect(ask(['Tell me about Antigravity', 'What is the Palate Swipe?']).doc?.link.href).toBe('/practices/plazgane-po-nebtseto');
  });

  it('repeats the last answer in the language asked for', () => {
    const a = ask(['What is fascia?', 'На български']);
    expect(a.lang).toBe('bg');
    expect(a.doc?.link.href).toBe('/learn/kakvo-e-fastsiya');
  });

  it('does not carry a topic into an unrelated question', () => {
    expect(ask(['Tell me about Antigravity', 'Как да се регистрирам?']).entry?.id).toBe('register');
  });
});

describe('language of the question', () => {
  it.each([
    ['Какво е фасция?', 'en', 'bg'],
    ['What is fascia?', 'bg', 'en'],
    ['KUKO WAY?', 'bg', 'bg'],
    ['Как работи KUKO WAY?', 'en', 'bg'],
    ['123', 'en', 'en'],
  ] as const)('%s (site in %s) → %s', (q, site, lang) => {
    expect(detectLanguage(q, site)).toBe(lang);
  });
});

describe('free and private', () => {
  it('uses no network, AI service or key', () => {
    const files = ['retrieval.ts', 'faq.ts', ...readdirSync(join(ROOT, 'modules', 'support', 'ted')).map((f) => `ted/${f}`)];
    for (const f of files) {
      const src = readFileSync(join(ROOT, 'modules', 'support', f), 'utf8');
      expect(src, f).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|anthropic|openai|api[_-]?key|process\.env\.[A-Z_]*(KEY|TOKEN)/i);
    }
  });

  it('keeps the knowledge base out of the page bundle (loaded only when the chat opens)', () => {
    const chat = readFileSync(join(ROOT, 'components', 'support', 'SupportChat.tsx'), 'utf8');
    expect(chat).toContain("import('@/modules/support/retrieval')");
    // Type-only imports are erased at build; value imports would bundle it.
    expect(chat).not.toMatch(/^import \{[^}]*\} from '@\/modules\/support\/(retrieval|ted\/(knowledge|search|compose|inventory))';/m);
  });
});
