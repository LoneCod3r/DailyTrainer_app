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

describe('the beginner acceptance question', () => {
  it.each([
    ['en', 'I’m a complete beginner. Where should I start with KUKO WAY, and what should I actually do first?'],
    ['bg', 'Напълно начинаещ съм. Откъде да започна с KUKO WAY и какво точно трябва да направя първо?'],
  ] as const)('%s: gives the sequence — Start Here now, then Body Scan #1, then the next practices', (lang, question) => {
    const a = answerQuestion(question);
    // One answer, not the FAQ's route summary followed by the same route again.
    expect(a.entry).toBeNull();
    expect(a.doc?.passageId).toBe('beginner');
    const doc = a.doc!;
    const text = [doc.text[lang], ...doc.blocks.flatMap((b) => [b.title?.[lang] ?? '', ...(b.kind === 'list' ? b.items.map((i) => i[lang]) : [b.text[lang]])])].join('\n');
    const scan = getAllPractices().find((p) => p.slug === 'body-scan-1')!;
    const startHere = lang === 'bg' ? 'Започни тук' : 'Start Here';
    // The direct answer states the sequence: Start Here, then Body Scan #1.
    expect(doc.text[lang].indexOf(startHere)).toBeGreaterThan(-1);
    expect(doc.text[lang].indexOf(startHere)).toBeLessThan(doc.text[lang].indexOf(localize(scan.title, lang).value));
    // 1. Start Here's six steps, each with the site's own summary, first.
    const steps = START_HERE_SECTION_IDS.map((id) => localize(startHereSummaries[id], lang).value);
    for (const s of steps) expect(text).toContain(s);
    // 2. Body Scan #1, quoted exactly as published (its own voice), with every step.
    for (const step of scan.instructions![0].steps) expect(text).toContain(localize(step, lang).value);
    expect(text).toContain(localize(scan.intro![0], lang).value);
    // The guide's safety rule, before what comes later.
    const physical = getPractitionerGuide().find((s) => s.id === 'physical')!;
    const rule = localize(physical.topics![3].text, lang).value;
    const firstThree = lang === 'bg' ? 'Първите три' : 'The first three';
    const order = [steps[0], localize(scan.instructions![0].steps[0], lang).value, rule, firstThree].map((s) => text.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    // Every quoted block names its source; Ted's own words are in "ти".
    for (const b of doc.blocks) expect(b.quote, JSON.stringify(b.title)).toBeTruthy();
    if (lang === 'bg') expect(formalForms([doc.text.bg, ...doc.blocks.map((b) => b.title?.bg ?? '')].join(' '))).toEqual([]);
    expect(text).not.toMatch(/From “|От „/);
    expect(doc.links[0].href).toBe('/practices/start-here');
    expect(doc.links.map((l) => l.href)).toEqual(expect.arrayContaining(['/practices/body-scan-1', '/practices/plazgane-po-nebtseto']));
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
