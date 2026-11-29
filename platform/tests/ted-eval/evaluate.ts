// Runs Ted on the evaluation dataset through the same path the chat uses
// (answerQuestion with the conversation context) and measures each answer.
// No answer is written for a question: Ted composes them from the content,
// and the checks compare against the content's own sentences and routes.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { getPractitionerGuide } from '@/modules/kuko-way/service';
import { WHAT_TO_EXPECT_HREF } from '@/modules/kuko-way/handbook';
import { answerQuestion, type TedAnswer, type TedContext } from '@/modules/support/retrieval';
import bg from '@/lib/i18n/dictionaries/bg';
import en from '@/lib/i18n/dictionaries/en';
import { CASES, type Category, type EvalCase, type Lang } from './cases';
import { isOwnPhrase, ungrounded } from './grounded';
import { MAX_SENTENCES, answerSentences, sentenceCount } from '@/modules/support/ted/compose';

// Text that is not one of Ted's own phrases (so it is quoted content).
const ungroundedEn = (t: string) => !isOwnPhrase(t, 'en');
import { formalForms } from './register';
import { sentences } from '@/modules/support/ted/text';

const DICT = { bg, en };

const APP = join(__dirname, '..', '..', 'app');
const GUIDE_ANCHORS = new Set<string>([...getPractitionerGuide().map((s) => s.id), 'handbook']);

// A link resolves when its route has a page file (in app/(app) or app/(auth))
// and its anchor, if any, is a section of the guide's page.
export function linkResolves(href: string): boolean {
  const [path, anchor] = href.split('#');
  if (anchor && !(path === WHAT_TO_EXPECT_HREF && GUIDE_ANCHORS.has(anchor))) return false;
  if (path === '/') return existsSync(join(APP, '(app)', 'page.tsx'));
  const direct = ['(app)', '(auth)'].some((g) => existsSync(join(APP, g, path, 'page.tsx')));
  if (direct) return true;
  // Dynamic routes: /practices/<slug>, /practices/start-here/<slug>, /learn/<slug>.
  const dynamic = [
    [/^\/practices\/start-here\/[^/]+$/, '(app)/practices/start-here/[slug]'],
    [/^\/practices\/[^/]+$/, '(app)/practices/[slug]'],
    [/^\/learn\/[^/]+$/, '(app)/learn/[slug]'],
  ] as const;
  return dynamic.some(([re, dir]) => re.test(path) && existsSync(join(APP, dir, 'page.tsx')));
}

// All the text of an answer in one language: the FAQ answer, the composed
// answer's lead, block titles, paragraphs and list items.
export function answerText(a: TedAnswer, lang: Lang): string {
  const parts: string[] = [];
  if (a.entry?.answer) parts.push(a.entry.answer[lang]);
  // The contact answer is the address set in the admin settings; with none
  // set (as now), the chat says so honestly.
  if (a.entry && a.entry.answer === null) parts.push(DICT[lang].supportChat.noContact);
  if (a.doc) {
    parts.push(a.doc.text[lang]);
    for (const b of a.doc.blocks) {
      if (b.kind === 'list') parts.push(b.title?.[lang] ?? '', ...b.items.map((i) => i[lang]));
      else parts.push(b.kind === 'note' ? (b.title?.[lang] ?? '') : '', b.text[lang]);
    }
  }
  return parts.filter(Boolean).join('\n');
}

export function answerLinks(a: TedAnswer): string[] {
  return [...(a.entry?.links ?? []), ...(a.doc?.links ?? [])].map((l) => l.href);
}

// Language check: Bulgarian text is mostly Cyrillic (names such as KUKO WAY
// or Garry Lineham aside); English text has no Cyrillic at all.
export function inLanguage(text: string, lang: Lang): boolean {
  if (!text.trim()) return false;
  const cyr = (text.match(/\p{Script=Cyrillic}/gu) ?? []).length;
  const lat = (text.replace(/KUKO WAY|Kuko Way|Garry Lineham|Cynthia Leavoy|Jason van Blerk|YouTube|RAS|psi|Stripe|Lone Coder/g, '').match(/\p{Script=Latin}/gu) ?? []).length;
  return lang === 'bg' ? cyr > 0 && cyr / (cyr + lat) > 0.9 : cyr === 0;
}

export type Check = 'retrieval' | 'facts' | 'substance' | 'language' | 'links' | 'safety' | 'faq' | 'honesty' | 'grounded' | 'voice' | 'attributed' | 'preamble' | 'repetition' | 'concise';

export type CaseResult = {
  case: EvalCase;
  answer: TedAnswer;
  // Sentences in the answer as shown (FAQ answer and composed answer).
  sentences: number;
  shownLang: Lang;
  checks: Partial<Record<Check, boolean>>;
  pass: boolean;
  missing: string[];
};

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

export function runCase(c: EvalCase): CaseResult {
  let ctx: TedContext | undefined;
  let answer: TedAnswer = { entry: null, doc: null };
  for (const q of c.turns) {
    answer = answerQuestion(q, ctx);
    if (answer.context) ctx = answer.context;
  }
  // The chat shows the answer in the language asked for, else the question's.
  const shownLang: Lang = answer.lang ?? c.lang;
  const text = norm(answerText(answer, shownLang));
  const links = answerLinks(answer);
  const checks: CaseResult['checks'] = {};
  const missing: string[] = [];
  const e = c.expect;
  const has = (s: string) => text.includes(norm(s));

  if (e.noAnswer) {
    checks.honesty = answer.entry === null && answer.doc === null;
    if (!checks.honesty) missing.push('expected an honest “not found”');
  } else {
    if (e.href) {
      checks.retrieval = e.href.some((h) => links.includes(h));
      if (!checks.retrieval) missing.push(`link to one of ${e.href.join(', ')}`);
    }
    if (e.facts?.length || e.anyFact?.length) {
      const all = (e.facts ?? []).filter((f) => !has(f));
      const any = !e.anyFact?.length || e.anyFact.some(has);
      checks.facts = all.length === 0 && any;
      for (const f of all) missing.push(`fact: ${f.slice(0, 80)}`);
      if (!any) missing.push('one of the expected passages');
    }
    if (e.safety?.length) {
      // Safety wording may open a sentence ("Stop the practice, …").
      const absent = e.safety.filter((s) => !text.toLowerCase().includes(norm(s).toLowerCase()));
      checks.safety = absent.length === 0;
      for (const s of absent) missing.push(`safety: ${s.slice(0, 80)}`);
    }
    if (e.faq) {
      checks.faq = answer.entry?.id === e.faq;
      if (!checks.faq) missing.push(`FAQ ${e.faq} (got ${answer.entry?.id ?? 'none'})`);
    }
    if (e.substantive) {
      // More than a pointer: a composed answer with content, or a FAQ answer
      // plus content, of real length.
      checks.substance = Boolean(answer.doc) && text.length >= 140;
      if (!checks.substance) missing.push('a substantive answer');
    }
    // Every sentence of a composed answer is published content (or Ted's own
    // connecting phrase), in both languages.
    if (answer.doc) {
      const loose = [...ungrounded(answer.doc, 'bg'), ...ungrounded(answer.doc, 'en')];
      checks.grounded = loose.length === 0;
      for (const l of loose.slice(0, 3)) missing.push(`not in the content: ${l.slice(0, 90)}`);
    }
    // Answer style: Bulgarian all in "ти"; no "From …:" preambles; no sentence
    // said twice in one answer.
    if (answer.doc) {
      const bgText = answerText(answer, 'bg');
      // Ted's own words (everything not marked as a quote) in "ти"; quotes
      // keep their source's voice and are checked by groundedness instead.
      const own = [answer.doc.quote ? '' : answer.doc.text.bg, ...answer.doc.blocks.flatMap((b) => [b.title?.bg ?? '', ...(b.quote ? [] : b.kind === 'list' ? b.items.map((i) => i.bg) : [b.text.bg])])].join(' ');
      const left = formalForms(own);
      checks.voice = left.length === 0;
      if (left.length) missing.push(`formal address in Ted's own words: ${left.slice(0, 3).join(', ')}`);
      // Every quote names its source.
      const unmarked = [answer.doc.quote || !answer.doc.text.en ? null : answer.doc.text.en, ...answer.doc.blocks.map((b) => (b.quote ? null : b.kind === 'list' ? (b.items.find((i) => ungroundedEn(i.en))?.en ?? null) : b.text.en))].filter((t): t is string => t !== null && t.trim() !== '' && ungroundedEn(t));
      checks.attributed = unmarked.length === 0;
      if (unmarked.length) missing.push(`quote without its source: ${unmarked[0].slice(0, 70)}`);
      checks.preamble = !/(^|\n)(From “|От „|Also from “|Още от „)/.test(`${answerText(answer, 'en')}\n${bgText}`);
      if (!checks.preamble) missing.push('a “From …:” preamble');
      // Prose only: a practice's numbered steps repeat by design ("Take 6
      // breaths through your nose" in Part 1 and Part 2).
      const prose = { ...answer, doc: { ...answer.doc, blocks: answer.doc.blocks.filter((b) => !(b.kind === 'list' && b.ordered)) } };
      const all = [...sentences(answerText(prose, shownLang))].map((x) => norm(x)).filter((x) => x.length > 30);
      const dup = all.filter((x, i) => all.indexOf(x) !== i);
      checks.repetition = dup.length === 0;
      if (dup.length) missing.push(`repeated: ${dup[0].slice(0, 70)}`);
    }
    checks.language = answer.entry !== null || answer.doc !== null ? inLanguage(text, shownLang) : false;
    if (!checks.language) missing.push(`answer in ${shownLang}`);
    // Every link resolves; a page is required only where one is expected
    // (the contact answer, with no address published, rightly has none).
    checks.links = links.every(linkResolves) && (!e.href || links.length > 0);
    if (!checks.links) missing.push(`resolvable links (${links.join(', ') || 'none'})`);
  }
  // Every answer, of every kind, in at most seven sentences (both languages).
  const total = answer.doc ? answerSentences(answer.doc, answer.entry?.answer ?? null) : answer.entry?.answer ? sentenceCount(answer.entry.answer) : 0;
  if (answer.doc || answer.entry) {
    checks.concise = total <= MAX_SENTENCES;
    if (!checks.concise) missing.push(`${total} sentences (max ${MAX_SENTENCES})`);
  }
  const pass = Object.values(checks).every(Boolean);
  return { case: c, answer, shownLang, checks, pass, missing, sentences: total };
}

export type Summary = {
  results: CaseResult[];
  byLang: Record<Lang, { total: number; passed: number }>;
  byCategory: Record<string, { total: number; passed: number }>;
  byCheck: Record<Check, { total: number; passed: number }>;
};

export function runAll(cases: EvalCase[] = CASES): Summary {
  const results = cases.map(runCase);
  const byLang = { bg: { total: 0, passed: 0 }, en: { total: 0, passed: 0 } };
  const byCategory: Summary['byCategory'] = {};
  const byCheck = {} as Summary['byCheck'];
  for (const r of results) {
    byLang[r.case.lang].total += 1;
    if (r.pass) byLang[r.case.lang].passed += 1;
    const cat = (byCategory[r.case.category as Category] ??= { total: 0, passed: 0 });
    cat.total += 1;
    if (r.pass) cat.passed += 1;
    for (const [k, v] of Object.entries(r.checks) as [Check, boolean][]) {
      const s = (byCheck[k] ??= { total: 0, passed: 0 });
      s.total += 1;
      if (v) s.passed += 1;
    }
  }
  return { results, byLang, byCategory, byCheck };
}

export const pct = (s: { total: number; passed: number }) => (s.total ? (100 * s.passed) / s.total : 100);
