// Ted's answers, composed from the knowledge base: published sentences quoted
// word for word, arranged by what the question asks for, with the pages they
// come from. The only words of Ted's own are the short connecting phrases in
// PHRASES (lead-ins, headings, lists of titles), never a fact about the body.
//
// How an answer reads:
//   • at most seven sentences (MAX_SENTENCES): the direct answer first, then
//     only what matters most for it, and a link to the full page for the rest;
//   • safety first: a practice's safety note, the practitioner's guide's
//     rules and the emergency note (112) are placed before anything else and
//     are never left out to stay short — the budget is cut from the rest;
//   • under the title of what it is about, with no "From X:" preamble; links
//     last.
// Two voices, kept apart: Ted's own words (PHRASES) speak to the visitor in
// the informal "ти" (Bulgarian) and conversational English; the published
// content is quoted exactly as approved — the handbook and the practice pages
// in their own "Вие" — and every quote is marked with its source. Quotes are
// whole sentences of the source; a shorter answer quotes fewer of them, never
// a changed one.
//
// LLM-ready seam: everything here takes retrieved evidence (chunks, practices,
// pages) and returns a structured DocAnswer. A different composer could take
// the same evidence; nothing upstream would change. Today it is deterministic
// and runs entirely in the browser — no model, API or paid service.
import { getAllPractices, getChildPractices, getHandbookSections, getPracticeBySlug, getPractitionerGuide, getTopLevelPractices } from '@/modules/kuko-way/service';
import { handbookSectionHref, START_HERE_SECTION_IDS, WHAT_TO_EXPECT_HREF } from '@/modules/kuko-way/handbook';
import { localize, type Practice } from '@/modules/kuko-way/types';
import { CHUNKS, LABELS, SITE_PAGES, VIDEO_TITLES, both, practiceHref, type Chunk, type SitePage } from './knowledge';
import { detectLanguage, sentences, termsOf, type Text } from './text';

// ---------------------------------------------------------------------------
// Answer shape

export type Link = { href: string; label: Text };

// `quote`: the text is quoted from published content, verbatim; the value is
// the source's name, shown with it ("Наръчник за начинаещи"). Without it the
// text is Ted's own. `safety`: never dropped to keep an answer short.
export type Block =
  | { kind: 'text'; title?: Text; text: Text; quote?: Text; safety?: boolean }
  | { kind: 'list'; ordered: boolean; title?: Text; items: Text[]; quote?: Text; safety?: boolean }
  | { kind: 'note'; tone: 'safety' | 'info'; title?: Text; text: Text; quote?: Text };

export type DocAnswer = {
  // The main passage, for tests and maintenance.
  passageId: string;
  source: string;
  // What the answer is about (a practice, a section), shown as its heading.
  heading?: Text;
  // The direct answer (may be empty when the blocks carry everything).
  text: Text;
  // The direct answer's source, when it is a quote.
  quote?: Text;
  // The main page.
  link: Link;
  blocks: Block[];
  // Every page the answer draws on, the main one first.
  links: Link[];
  // Every chunk quoted, for tests and maintenance.
  chunkIds: string[];
  // The practice or page the answer is about, for follow-up questions.
  entity?: string;
};

// ---------------------------------------------------------------------------
// Length

// No answer is longer than this many sentences, in either language.
export const MAX_SENTENCES = 7;

// Sentences in a text (the longer of its two languages). Headings, list
// titles, link labels and source names are not sentences.
export const sentenceCount = (t: Text): number => Math.max(sentences(t.bg).length, sentences(t.en).length);

function blockSentences(b: Block): number {
  if (b.kind === 'list') return b.items.reduce((n, i) => n + Math.max(1, sentenceCount(i)), 0);
  return sentenceCount(b.text);
}

// The sentences of an answer: its lead and every paragraph, note and list item
// (plus a FAQ answer shown before it, when given).
export function answerSentences(doc: DocAnswer, faqAnswer?: Text | null): number {
  return (faqAnswer ? sentenceCount(faqAnswer) : 0) + (doc.text.en || doc.text.bg ? sentenceCount(doc.text) : 0) + doc.blocks.reduce((n, b) => n + blockSentences(b), 0);
}

const isSafety = (b: Block) => (b.kind === 'note' ? b.tone === 'safety' : b.safety === true);

// ---------------------------------------------------------------------------
// Ted's own connecting words: Bulgarian in "ти", English conversational.

const q = (bgText: string, enText: string): Text => ({ bg: bgText, en: enText });
// A list of names in running text: "A, B и C" / "A, B and C".
const names = (items: Text[]): Text => {
  const list = (lang: 'bg' | 'en', and: string) => {
    const xs = items.map((i) => i[lang]);
    return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${and} ${xs[xs.length - 1]}`;
  };
  return q(list('bg', 'и'), list('en', 'and'));
};
const quoted = (items: Text[]): Text[] => items.map((t) => q(`„${t.bg}“`, `“${t.en}”`));

export const PHRASES = {
  read: (title: Text) => q(`Прочети „${title.bg}“`, `Read “${title.en}”`),
  open: (title: Text) => q(`Отвори „${title.bg}“`, `Open “${title.en}”`),
  steps: (part?: Text) => q(part ? `Стъпки (${part.bg}):` : 'Стъпки:', part ? `Steps (${part.en}):` : 'Steps:'),
  firstSteps: (part?: Text) => q(part ? `Първите стъпки (${part.bg}):` : 'Първите стъпки:', part ? `The first steps (${part.en}):` : 'The first steps:'),
  moreSteps: (n: number) => q(`Още ${n} стъпки има на страницата на практиката.`, `${n} more steps are on the practice page.`),
  safetyGuide: q('Безопасност – по ръководството за практикуващи:', 'Safety – from the practitioner’s guide:'),
  handbookAdds: q('Наръчникът добавя:', 'The handbook adds:'),
  authority: q(
    'Където наръчникът казва друго, следвай ръководството за практикуващи – то е актуалната насока.',
    'Where the handbook says otherwise, follow the practitioner’s guide – it’s the current guidance.',
  ),
  careNow: q('Веднага:', 'Right away:'),
  recommendLead: q('Тези практики работят точно с това:', 'These practices work with exactly this:'),
  practicesSummary: (n: number, list: Text) => q(`В сайта има ${n} практики: ${list.bg}.`, `There are ${n} practices on the site: ${list.en}.`),
  organIncludes: (title: Text, n: number, list: Text) => q(`„${title.bg}“ включва ${n} части: ${list.bg}.`, `“${title.en}” includes ${n} parts: ${list.en}.`),
  videosSummary: (n: number, list: Text) =>
    q(`В „Безплатни видеа“ има ${n} видеа от YouTube канала на KUKO WAY, например ${list.bg}.`, `Free Videos has ${n} videos from the KUKO WAY YouTube channel, for example ${list.en}.`),
  chapterTopics: (list: Text) => q(`Темите в тази глава: ${list.bg}.`, `The topics in this chapter: ${list.en}.`),
  moreItems: (n: number, title: Text) => q(`Всички ${n} са в „${title.bg}“.`, `All ${n} are in “${title.en}”.`),
  beginnerLead: (title: Text) =>
    q(
      `Започни от „Започни тук“, после направи първата практика – „${title.bg}“, и чак след това продължи със следващите практики.`,
      `Begin with Start Here, then do your first practice – “${title.en}” – and only after that move on to the next practices.`,
    ),
  beginnerNow: (n: number) => q(`Сега: прочети „Започни тук“ – ${n} кратки стъпки с основите.`, `Now: read Start Here – ${n} short steps with the basics.`),
  beginnerThen: (title: Text) => q(`После: направи първата си практика, „${title.bg}“.`, `Then: do your first practice, “${title.en}”.`),
  beginnerLater: (list: Text) => q(`По-късно: продължи с първите три маневри – ${list.bg}.`, `Later: move on to the first three maneuvers – ${list.en}.`),
  beginnerKeepInMind: q('Докато практикуваш – по ръководството за практикуващи:', 'While you practise – from the practitioner’s guide:'),
  seatedPractices: q('Практики, чиито стъпки започват седнал:', 'Practices whose steps start seated:'),
  compareLead: q('Ето ги една до друга:', 'Here they are side by side:'),
  suggest: q('Имаш предвид някоя от тези?', 'Did you mean one of these?'),
  dynamic: q('Не виждам текущия списък оттук – страницата показва какво е публикувано в момента.', 'I can’t see the current list from here – the page shows what’s published right now.'),
  noMore: q('Нямам повече публикувана информация по тази тема.', 'I don’t have more published information on this topic.'),
  clarifyLive: q('Какво имаш предвид с „на живо“ – среща на живо с екипа на KUKO WAY или нещо друго? Кажи ми малко повече.', 'What do you mean by “live” – a live session with the KUKO WAY team, or something else? Tell me a little more.'),
};

// ---------------------------------------------------------------------------
// Where a quote comes from, as the visitor knows it

export const SOURCES = {
  guide: q('Ръководство за практикуващи', 'Practitioner’s guide'),
  handbook: q('Наръчник за начинаещи', 'Beginner’s handbook'),
  practice: (title: Text) => q(`Страницата „${title.bg}“`, `The “${title.en}” page`),
  practices: q('Страниците на практиките', 'The practice pages'),
  overview: q('„За практиката“', '“About the Practice”'),
  startHere: q('„Започни тук“', 'Start Here'),
  page: (title: Text) => q(`Страницата „${title.bg}“`, `The “${title.en}” page`),
};

function sourceOf(c: Chunk): Text {
  if (c.kind === 'guide') return SOURCES.guide;
  if (c.kind === 'handbook') return SOURCES.handbook;
  if (c.kind === 'overview') return SOURCES.overview;
  if (c.kind === 'summary') return SOURCES.startHere;
  if (c.kind === 'page') return SOURCES.page(c.title);
  return SOURCES.practice(c.title);
}

// ---------------------------------------------------------------------------
// Helpers

const join = (parts: Text[], sep = ' '): Text => ({ bg: parts.map((p) => p.bg).filter(Boolean).join(sep), en: parts.map((p) => p.en).filter(Boolean).join(sep) });
// Whole sentences, the first n (the two languages have the same sentences, in
// the same order).
const firstSentences = (text: Text, n: number): Text => ({ bg: sentences(text.bg).slice(0, n).join(' '), en: sentences(text.en).slice(0, n).join(' ') });
const lastSentence = (text: Text): Text => ({ bg: sentences(text.bg).slice(-1)[0] ?? '', en: sentences(text.en).slice(-1)[0] ?? '' });
const item = (title: Text, text: Text): Text => q(`${title.bg} – ${text.bg}`, `${title.en} – ${text.en}`);
const empty = q('', '');

function addLink(links: Link[], link: Link) {
  if (!links.some((l) => l.href === link.href)) links.push(link);
}

// The answer, within MAX_SENTENCES. Every composer below is written to its
// budget; this only guards it: if an answer still came out longer, whole
// non-safety parts are left out from the end — never a safety note, and never
// part of a sentence.
function answer(
  main: { id: string; source: string; heading?: Text; text: Text; quote?: Text; link: Link; entity?: string },
  blocks: Block[] = [],
  extra: Link[] = [],
  chunkIds: string[] = [],
): DocAnswer {
  const links: Link[] = [];
  addLink(links, main.link);
  for (const l of extra) addLink(links, l);
  const doc: DocAnswer = {
    passageId: main.id,
    source: main.source,
    heading: main.heading,
    text: main.text,
    quote: main.quote,
    link: main.link,
    blocks: [...blocks],
    links,
    chunkIds: [main.id, ...chunkIds.filter((c) => c !== main.id)],
    entity: main.entity,
  };
  while (answerSentences(doc) > MAX_SENTENCES) {
    const at = doc.blocks.map((b, i) => (isSafety(b) ? -1 : i)).filter((i) => i >= 0).pop();
    if (at === undefined) break;
    doc.blocks.splice(at, 1);
  }
  return doc;
}

const discomfortLink: Link = { href: `${WHAT_TO_EXPECT_HREF}#discomfort`, label: LABELS.discomfortLink };

// The guide's items by section and heading (in English, stable).
function guideItem(sectionId: string, titleEn: string): { chunk: Chunk; title: Text; text: Text } {
  const chunk = CHUNKS.find((c) => c.kind === 'guide' && c.href.endsWith(`#${sectionId}`) && c.title.en === titleEn);
  if (!chunk) throw new Error(`guide item missing: ${sectionId} › ${titleEn}`);
  return { chunk, title: chunk.title, text: chunk.text };
}
const guideWarning = () => CHUNKS.find((c) => c.kind === 'guide' && c.href.endsWith('#discomfort') && /112/.test(c.text.bg))!;
const warningTitle = () => both(getPractitionerGuide().find((s) => s.warning)!.warning!.title);
const guideCards = () => CHUNKS.filter((c) => c.kind === 'guide' && c.href.endsWith('#discomfort') && !/112/.test(c.text.bg));
const careSection = () => getPractitionerGuide().find((s) => s.id === 'discomfort')!;
const signals = () => guideItem('physical', 'Paying Attention to Your Body’s Signals');

// What to do right away when something feels wrong — the guide's first four
// care cards (rest, calm breathing, water, noticing), up to `max` of them.
// The rest of the care list is on the page the answer links to.
function careNow(max: number, except?: string): Extract<Block, { kind: 'list' }> | null {
  const cards = guideCards()
    .filter((c) => guideCards().indexOf(c) < 4 && c.id !== except)
    .slice(0, max);
  return cards.length ? { kind: 'list', ordered: false, title: PHRASES.careNow, items: cards.map((c) => item(c.title, c.text)), quote: SOURCES.guide, safety: true } : null;
}
const warningNote = (): Block => ({ kind: 'note', tone: 'safety', title: warningTitle(), text: guideWarning().text, quote: SOURCES.guide });
const WARNING_SENTENCES = () => sentenceCount(guideWarning().text);

// The sentence of a text that shares most terms with the question (first on
// a tie), so a list item quotes what is relevant, not just the opening.
function bestSentence(text: string, question: string): string {
  const qs = new Set(termsOf(question).map((t) => t.stem));
  let best = '';
  let bestScore = -1;
  for (const s of sentences(text)) {
    const score = termsOf(s).filter((t) => qs.has(t.stem)).length;
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

// Sentences of `text` that say something not already said: a sentence whose
// words mostly appear in one already shown is left out ("stop the practice"
// once is enough).
function newSentences(text: Text, shown: Text[], about: RegExp[] = []): Text {
  const seen = shown.flatMap((s) => sentences(s.en)).map((s) => new Set(termsOf(s).map((t) => t.stem)));
  // From the sentence that names what was asked about ("If you feel dizzy…")
  // onwards: what comes before it in the paragraph is about something else.
  const ss = sentences(text.en);
  const start = about.length ? Math.max(0, ss.findIndex((s, i) => about.some((re) => re.test(s) || re.test(sentences(text.bg)[i] ?? '')))) : 0;
  const keep = ss.map((s, i) => {
    if (i < start) return false;
    const words = new Set(termsOf(s).map((t) => t.stem));
    // Questions to the reader ("Do you feel lighter?") are prompts, not guidance.
    if (s.trim().endsWith('?')) return false;
    if (words.size === 0) return true;
    return !seen.some((other) => [...words].filter((w) => other.has(w)).length / words.size >= 0.6);
  });
  const pick = (lang: 'bg' | 'en') => {
    const ss = sentences(text[lang]);
    return ss.length === keep.length ? ss.filter((_, i) => keep[i]).join(' ') : text[lang];
  };
  return { bg: pick('bg'), en: pick('en') };
}

// The answer starts where the passage answers the question: if a later
// sentence matches the question clearly better than the opening ("what
// should I drink" → "Support recovery with water…"), the quote starts there.
// Same sentences, same order — only the opening ones are left out.
function fromBest(text: Text, question: string, title?: Text): Text {
  if (!question) return text;
  const lang = detectLanguage(question, 'en');
  const heading = new Set(title ? [...termsOf(title.bg), ...termsOf(title.en)].map((t) => t.loose) : []);
  const qs = new Set(termsOf(question).map((t) => t.loose).filter((t) => !heading.has(t)));
  const score = (s: string) => new Set(termsOf(s).map((t) => t.loose).filter((t) => qs.has(t))).size;
  const ss = sentences(text[lang]);
  let best = 0;
  ss.forEach((s, i) => {
    if (score(s) > score(ss[best])) best = i;
  });
  const i = best >= 2 ? best : 0;
  const pick = (l: 'bg' | 'en') => sentences(text[l]).slice(i).join(' ') || text[l];
  return i === 0 || sentences(text.bg).length !== sentences(text.en).length ? text : { bg: pick('bg'), en: pick('en') };
}

// ---------------------------------------------------------------------------
// One passage (with one supporting passage from another place)

// The main passage together with the rest of its sub-section (same chapter,
// same heading), in order, so the answer can start at its best sentence.
function section(main: Chunk): { text: Text; ids: string[] } {
  if (main.kind !== 'handbook' && main.kind !== 'overview') return { text: main.text, ids: [main.id] };
  const parts = CHUNKS.filter((c) => c.kind === main.kind && c.entity === main.entity && c.title.en === main.title.en);
  return { text: join(parts.map((p) => p.text)), ids: parts.map((p) => p.id) };
}

export function passageAnswer(main: Chunk, supporting: Chunk[] = [], { whole = false, question = '' }: { whole?: boolean; question?: string } = {}): DocAnswer {
  const blocks: Block[] = [];
  const extra: Link[] = [];
  const grouped = whole ? section(main) : { text: main.text, ids: [main.id] };
  // A practice's own safety note comes with any passage about it.
  const note = main.kind !== 'practice-safety' && main.entity.startsWith('practice:') ? CHUNKS.find((x) => x.kind === 'practice-safety' && x.entity === main.entity) : undefined;
  let budget = MAX_SENTENCES - (note ? sentenceCount(note.text) : 0);
  // The answer: up to three sentences of the section, from where it answers.
  // The answer starts at the sentence that answers the question or, failing
  // that, includes the paragraph that was found (a window of whole sentences
  // that reaches it), not only the section's opening.
  const n = Math.min(3, budget);
  const best = fromBest(grouped.text, question, main.title);
  const at = grouped.ids.indexOf(main.id);
  let lead = firstSentences(best, n);
  if (best === grouped.text && at > 0) {
    // Per language: sentence splitting can differ ("т. нар.").
    const window = (l: 'bg' | 'en') => {
      const before = grouped.ids.slice(0, at).reduce((k, id) => k + sentences(CHUNKS.find((c) => c.id === id)!.text[l]).length, 0);
      const ss = sentences(grouped.text[l]);
      const start = Math.max(0, Math.min(before, ss.length - n));
      return ss.slice(start, start + n).join(' ');
    };
    lead = { bg: window('bg'), en: window('en') };
  }
  budget -= sentenceCount(lead);
  // A care card from the guide is one line: the other right-away cards
  // belong with it.
  if (main.kind === 'guide' && main.href.endsWith('#discomfort') && !/112/.test(main.text.bg)) {
    const care = careNow(Math.min(3, budget), main.id);
    if (care) {
      blocks.push(care);
      budget -= blockSentences(care);
    }
  }
  // One supporting passage that adds a part of the answer, in two sentences.
  for (const s of supporting.slice(0, 1)) {
    if (budget < 1) break;
    const text = firstSentences(s.text, Math.min(2, budget));
    blocks.push({ kind: 'text', title: s.title, text, quote: sourceOf(s) });
    budget -= sentenceCount(text);
    extra.push({ href: s.href, label: PHRASES.read(s.title) });
  }
  if (note) blocks.push({ kind: 'note', tone: 'safety', title: LABELS.important, text: note.text, quote: sourceOf(note) });
  if ([main, ...supporting].some((c) => c.safety)) addLink(extra, discomfortLink);
  return answer(
    { id: main.id, source: main.source, heading: main.title, text: lead, quote: sourceOf(main), link: { href: main.href, label: PHRASES.read(main.title) }, entity: main.entity },
    blocks,
    extra,
    [...grouped.ids, ...supporting.slice(0, 1).map((s) => s.id)],
  );
}

// ---------------------------------------------------------------------------
// A handbook chapter: its own opening, or the topics it covers with the first
// sentence of each. "What to Expect" answers with the practitioner's guide.

export function chapterAnswer(sectionId: string): DocAnswer {
  if (sectionId === 'what-to-expect') return expectAnswer();
  const s = getHandbookSections().find((x) => x.id === sectionId)!;
  const title = both(s.title);
  const href = handbookSectionHref(s);
  const blocks: Block[] = [];
  let lead: Text = empty;
  let leadQuote: Text | undefined;
  const own = s.paragraphs ?? [];
  if (own.length && !own.every((p) => p.list)) {
    // Prose: its first three sentences.
    lead = firstSentences(join(own.map(both)), 3);
    leadQuote = SOURCES.handbook;
  } else if (own.length) {
    // A list (beliefs, tips): up to six items, a sentence each, and where the rest are.
    const items = own.slice(0, 6).map((p) => firstSentences(both(p), 1));
    blocks.push({ kind: 'list', ordered: own[0].list === 'ordered', items, quote: SOURCES.handbook });
    if (own.length > 6) blocks.push({ kind: 'text', text: PHRASES.moreItems(own.length, title) });
  }
  if (s.subsections?.length) {
    const subs = s.subsections;
    if (!lead.en) lead = PHRASES.chapterTopics(names(subs.map((x) => both(x.title))));
    const room = MAX_SENTENCES - sentenceCount(lead) - blocks.reduce((n, b) => n + blockSentences(b), 0);
    const items = subs.slice(0, Math.min(3, room)).map((sub) => item(both(sub.title), firstSentences(both(sub.paragraphs[0]), 1)));
    if (items.length) blocks.push({ kind: 'list', ordered: false, items, quote: SOURCES.handbook });
  }
  return answer({ id: `chapter:${sectionId}`, source: `content/start-here.ts › ${sectionId}`, heading: title, text: lead, quote: leadQuote, link: { href, label: PHRASES.read(title) }, entity: `chapter:${sectionId}` }, blocks);
}

// What to expect, from the practitioner's guide. Its three sections — the
// body, the thoughts, the emotions — each have a topic that says what may come
// up (`lead`) and, for the body and the emotions, the guide's rule for when to
// stop (`safety`). Everything is quoted whole, sentence by sentence.
export type ExpectAspect = 'physical' | 'mental' | 'emotional';
const ASPECTS: Record<ExpectAspect, { lead: string; safety?: string }> = {
  physical: { lead: 'Individual Body Responses', safety: 'Paying Attention to Your Body’s Signals' },
  mental: { lead: 'From Tension to Clarity' },
  emotional: { lead: 'Space for the Experience', safety: 'Support When You Need It' },
};
const guideSection = (id: string) => getPractitionerGuide().find((s) => s.id === id)!;
const sectionLink = (id: string): Link => ({ href: `${WHAT_TO_EXPECT_HREF}#${id}`, label: PHRASES.read(both(guideSection(id).title)) });

// "What might I experience during my first practices?": the guide's own
// answer (changes you may notice), what may come up in the body, the thoughts
// and the emotions — a sentence each — and its rule for when to stop.
export function expectAnswer(): DocAnswer {
  const intro = guideSection('introduction');
  const rule = signals();
  const handbook = getHandbookSections().find((x) => x.id === 'what-to-expect')!;
  const leads = (Object.keys(ASPECTS) as ExpectAspect[]).map((id) => ({ id, section: guideSection(id), item: guideItem(id, ASPECTS[id].lead) }));
  return answer(
    {
      id: 'expect',
      source: 'content/practitioner-guide.ts › introduction, physical, mental, emotional',
      heading: both(intro.title),
      text: both(intro.paragraphs![1]),
      quote: SOURCES.guide,
      link: { href: `${WHAT_TO_EXPECT_HREF}#introduction`, label: PHRASES.read(both(intro.title)) },
      entity: 'chapter:what-to-expect',
    },
    [
      { kind: 'list', ordered: false, items: leads.map((l) => item(both(l.section.title), firstSentences(l.item.text, 1))), quote: SOURCES.guide },
      { kind: 'note', tone: 'safety', title: PHRASES.safetyGuide, text: rule.text, quote: SOURCES.guide },
    ],
    [...leads.map((l) => sectionLink(l.id)), discomfortLink, { href: handbookSectionHref(handbook), label: PHRASES.read(both(handbook.title)) }],
    [...leads.map((l) => l.item.chunk.id), rule.chunk.id],
  );
}

// One of the three ("What physical sensations might I notice?", „А
// психически?“): under the section's title, what may come up (two sentences),
// the section's other topics (a sentence each), and its rule for when to stop.
// For the body, the rule is the guide's: practise without pushing through
// pain, and stop at pain, nausea, dizziness or unusual sweating.
export function aspectAnswer(id: ExpectAspect): DocAnswer {
  const section = guideSection(id);
  const { lead: leadTitle, safety: safetyTitle } = ASPECTS[id];
  const lead = guideItem(id, leadTitle);
  const ids = [lead.chunk.id];
  const blocks: Block[] = [];
  let safety: Block | null = null;
  if (id === 'physical') {
    const limits = guideItem('physical', 'Respecting Your Own Limits');
    const rule = signals();
    safety = { kind: 'note', tone: 'safety', title: PHRASES.safetyGuide, text: join([lastSentence(limits.text), rule.text]), quote: SOURCES.guide };
    ids.push(limits.chunk.id, rule.chunk.id);
  } else if (safetyTitle) {
    const s = guideItem(id, safetyTitle);
    safety = { kind: 'note', tone: 'safety', title: s.title, text: s.text, quote: SOURCES.guide };
    ids.push(s.chunk.id);
  }
  const shown = new Set([leadTitle, safetyTitle, id === 'physical' ? 'Respecting Your Own Limits' : '']);
  const others = (section.topics ?? []).map((t) => guideItem(id, localize(t.title, 'en').value)).filter((t) => !shown.has(t.title.en));
  const budget = MAX_SENTENCES - sentenceCount(lead.text) - (safety ? blockSentences(safety) : 0);
  const items = others.slice(0, Math.max(0, budget)).map((t) => item(t.title, firstSentences(t.text, 1)));
  if (items.length) blocks.push({ kind: 'list', ordered: false, items, quote: SOURCES.guide });
  ids.push(...others.slice(0, items.length).map((t) => t.chunk.id));
  if (safety) blocks.push(safety);
  return answer(
    {
      id: `expect:${id}`,
      source: `content/practitioner-guide.ts › ${id}`,
      heading: both(section.title),
      text: lead.text,
      quote: SOURCES.guide,
      link: sectionLink(id),
      entity: 'chapter:what-to-expect',
    },
    blocks,
    [discomfortLink],
    ids,
  );
}

// ---------------------------------------------------------------------------
// A practice: what it is (overview), how to do it, what it's good for, or
// whether it's safe. Its safety note — and its parent's, for the parts of
// Organ Reset — always comes with it; the guide's rule comes with how-to and
// safety answers. The rest fills what is left of the seven sentences. A
// follow-up ("And the benefits?") answers only that, without the intro again.

export type PracticeFocus = 'overview' | 'howto' | 'benefits' | 'safety';

export function practiceAnswer(practice: Practice, focus: PracticeFocus, { followUp = false }: { followUp?: boolean } = {}): DocAnswer {
  const title = both(practice.title);
  const intro = (practice.intro ?? []).map(both);
  const children = getChildPractices(practice);
  const parent = practice.parentId ? getAllPractices().find((p) => p.id === practice.parentId) : undefined;
  const src = SOURCES.practice(title);
  const ids: string[] = [];

  // Safety first.
  const safety: Block[] = [];
  if (practice.safetyNote) {
    safety.push({ kind: 'note', tone: 'safety', title: LABELS.important, text: both(practice.safetyNote), quote: src });
    ids.push(`practice:${practice.slug}:safety`);
  }
  if (parent?.safetyNote) {
    safety.push({ kind: 'note', tone: 'safety', title: q(`${LABELS.important.bg} – „${both(parent.title).bg}“`, `${LABELS.important.en} – “${both(parent.title).en}”`), text: both(parent.safetyNote), quote: SOURCES.practice(both(parent.title)) });
  }
  const steps = practice.instructions ?? [];
  if (focus === 'safety' || (focus === 'howto' && steps.length)) {
    // With two practice notes already, the guide's stop rule alone (its first
    // sentence) keeps room for the steps; the notes carry the medical advice.
    const ruleText = safety.length >= 2 && focus === 'howto' ? firstSentences(signals().text, 1) : signals().text;
    safety.push({ kind: 'note', tone: 'safety', title: PHRASES.safetyGuide, text: ruleText, quote: SOURCES.guide });
    ids.push(signals().chunk.id);
  }
  let budget = MAX_SENTENCES - safety.reduce((n, b) => n + blockSentences(b), 0);
  const blocks: Block[] = [];
  let lead: Text = empty;

  if (focus === 'howto' && steps.length) {
    // One sentence of context, then the first steps and how many more there are.
    if (!followUp && intro.length && budget >= 4) {
      lead = firstSentences(intro[0], 1);
      budget -= 1;
    }
    const all = steps.flatMap((g) => g.steps);
    const show = Math.max(1, Math.min(all.length, all.length <= budget ? budget : budget - 1));
    const group = steps[0];
    const firstGroup = group.steps.slice(0, show);
    blocks.push({ kind: 'list', ordered: true, title: show < all.length ? PHRASES.firstSteps(group.label ? both(group.label) : undefined) : PHRASES.steps(group.label ? both(group.label) : undefined), items: firstGroup.map(both), quote: src });
    ids.push(`practice:${practice.slug}:steps:0`);
    budget -= firstGroup.length;
    if (firstGroup.length < all.length && budget >= 1) blocks.push({ kind: 'text', text: PHRASES.moreSteps(all.length - firstGroup.length) });
  } else {
    if (!followUp && intro.length && focus !== 'safety') {
      lead = firstSentences(intro[0], Math.min(focus === 'benefits' ? 1 : 2, budget));
      budget -= sentenceCount(lead);
    } else if (!followUp && intro.length && focus === 'safety' && budget >= 1) {
      lead = firstSentences(intro[0], 1);
      budget -= 1;
    }
    if (children.length && budget >= 1) {
      blocks.push({ kind: 'text', text: PHRASES.organIncludes(title, children.length, names(children.map((c) => both(c.title)))) });
      budget -= 1;
    }
    if (focus !== 'safety' && practice.benefits?.length && budget >= 1) {
      const items = practice.benefits.slice(0, Math.min(3, budget)).map(both);
      blocks.push({ kind: 'list', ordered: false, title: LABELS.benefits, items, quote: src });
      ids.push(`practice:${practice.slug}:benefits`);
      budget -= items.length;
    } else if (focus === 'overview' && steps.length && budget >= 2) {
      // No benefits listed (the body scans): what it consists of — its first steps.
      const all = steps.flatMap((g) => g.steps);
      const show = Math.min(3, steps[0].steps.length, all.length <= budget ? budget : budget - 1);
      blocks.push({ kind: 'list', ordered: true, title: show < all.length ? PHRASES.firstSteps() : PHRASES.steps(), items: steps[0].steps.slice(0, show).map(both), quote: src });
      ids.push(`practice:${practice.slug}:steps:0`);
      if (show < all.length && budget - show >= 1) blocks.push({ kind: 'text', text: PHRASES.moreSteps(all.length - show) });
    }
  }
  const extra: Link[] = children.map((c) => ({ href: practiceHref(c), label: PHRASES.open(both(c.title)) }));
  if (parent) extra.push({ href: practiceHref(parent), label: PHRASES.open(both(parent.title)) });
  extra.push(discomfortLink);
  return answer(
    {
      id: `practice:${practice.slug}:${focus}`,
      source: `content/practices.ts › ${practice.id}`,
      heading: title,
      text: lead,
      quote: lead.en ? src : undefined,
      link: { href: practiceHref(practice), label: PHRASES.read(title) },
      entity: `practice:${practice.id}`,
    },
    [...blocks, ...safety],
    extra,
    ids,
  );
}

// ---------------------------------------------------------------------------
// Recommendations: up to three practices whose own description matches the
// question, a sentence each, with the site's disclaimer.

export function recommendAnswer(matches: { practice: Practice; text: Text }[]): DocAnswer {
  const top = matches.slice(0, 3);
  const first = top[0].practice;
  return answer(
    { id: `practice:${first.slug}:recommend`, source: 'content/practices.ts', text: PHRASES.recommendLead, link: { href: practiceHref(first), label: PHRASES.open(both(first.title)) } },
    [
      { kind: 'list', ordered: false, items: top.map((m) => item(both(m.practice.title), m.text)), quote: SOURCES.practices },
      { kind: 'note', tone: 'info', text: LABELS.disclaimerNote, quote: SOURCES.page(SITE_PAGES.find((p) => p.id === 'practice')!.title) },
    ],
    [...top.slice(1).map((m) => ({ href: practiceHref(m.practice), label: PHRASES.open(both(m.practice.title)) })), discomfortLink],
    top.map((m) => `practice:${m.practice.slug}`),
  );
}

export function recommendSentence(text: Text, question: string): Text {
  return { bg: bestSentence(text.bg, question), en: bestSentence(text.en, question) };
}

// ---------------------------------------------------------------------------
// Lists: one sentence naming them, and the page with all of them.

export function practicesListAnswer(): DocAnswer {
  const top = getTopLevelPractices();
  const library = SITE_PAGES.find((p) => p.id === 'library')!;
  return answer(
    {
      id: 'list:practices',
      source: 'content/practices.ts',
      text: PHRASES.practicesSummary(getAllPractices().filter((p) => p.instructions?.length).length, names(top.map((p) => both(p.title)))),
      link: { href: library.href, label: PHRASES.open(library.title) },
    },
    [],
    [{ href: '/practices/feel-better-now', label: PHRASES.open(SITE_PAGES.find((p) => p.id === 'feel-better-now')!.title) }],
  );
}

export function videosAnswer(): DocAnswer {
  const page = SITE_PAGES.find((p) => p.id === 'free-videos')!;
  return answer({
    id: 'list:videos',
    source: 'content/free-videos.ts',
    text: PHRASES.videosSummary(VIDEO_TITLES.length, names(quoted(VIDEO_TITLES.slice(0, 2)))),
    link: { href: page.href, label: PHRASES.open(page.title) },
  });
}

// ---------------------------------------------------------------------------
// The beginner's path — the mandatory acceptance question, in seven
// sentences: the sequence in one sentence; what to do now, then and later;
// and the practitioner's guide's rule for while you practise. Each step's
// page is linked for the full content.

export function beginnerAnswer(): DocAnswer {
  const scan = getPracticeBySlug('body-scan-1')!;
  const scanTitle = both(scan.title);
  const limits = guideItem('physical', 'Respecting Your Own Limits');
  const rule = signals();
  const evolution = getHandbookSections().find((s) => s.id === 'evolution-of-training')!;
  const firstThree = ['plazgane-po-nebtseto', 'palno-usukvane', 'antigravitatsiya'].map((slug) => getPracticeBySlug(slug)!);
  const startHere = SITE_PAGES.find((p) => p.id === 'start-here')!;
  return answer(
    {
      id: 'beginner',
      source: 'content/start-here.ts + content/practices.ts + content/practitioner-guide.ts',
      text: PHRASES.beginnerLead(scanTitle),
      link: { href: startHere.href, label: PHRASES.open(startHere.title) },
    },
    [
      {
        kind: 'list',
        ordered: true,
        items: [PHRASES.beginnerNow(START_HERE_SECTION_IDS.length), PHRASES.beginnerThen(scanTitle), PHRASES.beginnerLater(names(quoted(firstThree.map((p) => both(p.title)))))],
      },
      // "Practise without pushing through pain or forcing the movement." and
      // the stop rule.
      { kind: 'note', tone: 'safety', title: PHRASES.beginnerKeepInMind, text: join([lastSentence(limits.text), rule.text]), quote: SOURCES.guide },
    ],
    [
      { href: practiceHref(scan), label: PHRASES.open(scanTitle) },
      ...firstThree.map((p) => ({ href: practiceHref(p), label: PHRASES.open(both(p.title)) })),
      { href: `${WHAT_TO_EXPECT_HREF}#physical`, label: PHRASES.read(both(getPractitionerGuide().find((s) => s.id === 'physical')!.title)) },
      { href: handbookSectionHref(evolution), label: PHRASES.read(both(evolution.title)) },
    ],
    [limits.chunk.id, rule.chunk.id],
  );
}

// ---------------------------------------------------------------------------
// Safety and what to expect: the guide's instruction is the answer (current
// guidance), with the emergency note (112) where it applies — both always.
// What is left of the seven sentences goes, in order, to the guide's other
// relevant points, what to do right away, and only then to what the handbook
// adds that hasn't been said (with the note that the guide applies).

export function safetyAnswer(options: { guide: Chunk[]; handbook: Chunk[]; cards: boolean; emergency: boolean; about?: RegExp[] }): DocAnswer {
  const warning = guideWarning();
  const [main, ...moreGuide] = options.guide;
  const blocks: Block[] = [];
  const ids: string[] = [];
  const shown: Text[] = [];
  const extra: Link[] = [discomfortLink];
  // The emergency note: first when the question is about an emergency, last
  // when the guide's answer or the care steps call for it.
  const leadIsWarning = main?.id === warning.id;
  const trailingWarning = !leadIsWarning && !options.emergency && (options.cards || main?.safety === true);
  let budget = MAX_SENTENCES - (main ? sentenceCount(main.text) : 0) - (leadIsWarning || options.emergency || trailingWarning ? WARNING_SENTENCES() : 0);
  if (main) shown.push(main.text);
  if (options.emergency && !leadIsWarning) {
    blocks.push(warningNote());
    shown.push(warning.text);
    ids.push(warning.id);
  }
  for (const g of moreGuide) {
    if (sentenceCount(g.text) > budget) continue;
    blocks.push({ kind: 'text', title: g.title, text: g.text, quote: SOURCES.guide, safety: true });
    shown.push(g.text);
    ids.push(g.id);
    extra.push({ href: g.href, label: PHRASES.read(g.title) });
    budget -= sentenceCount(g.text);
  }
  if (options.cards && budget >= 1) {
    const care = careNow(Math.min(4, budget), main?.id);
    if (care) {
      blocks.push(care);
      shown.push(...care.items);
      budget -= blockSentences(care);
    }
  }
  // The handbook, only if it adds something and there is room for it and the
  // note that the guide applies.
  if (budget >= 2) {
    for (const h of options.handbook) {
      const added = firstSentences(newSentences(h.text, shown, options.about), budget - 1);
      if (!added.en.trim()) continue;
      blocks.push({ kind: 'text', title: PHRASES.handbookAdds, text: added, quote: sourceOf(h) });
      blocks.push({ kind: 'note', tone: 'info', text: PHRASES.authority });
      extra.push({ href: h.href, label: PHRASES.read(h.title) });
      ids.push(h.id);
      break;
    }
  }
  if (trailingWarning) {
    blocks.push(warningNote());
    ids.push(warning.id);
  }
  // "What should I do if I feel discomfort?": what to do right away is the
  // answer, under the guide's own heading.
  if (!main) {
    const care = careSection();
    const first = guideCards()[0];
    return answer(
      { id: first.id, source: first.source, heading: both(care.title), text: empty, link: { href: discomfortLink.href, label: PHRASES.read(both(care.title)) }, entity: first.entity },
      blocks,
      extra,
      ids,
    );
  }
  return answer({ id: main.id, source: main.source, text: main.text, quote: SOURCES.guide, link: { href: main.href, label: PHRASES.read(main.title) }, entity: main.entity }, blocks, extra, ids);
}

export const GUIDE = { item: guideItem, warning: guideWarning, cards: guideCards };

// ---------------------------------------------------------------------------
// Seated practice

export function seatedAnswer(): DocAnswer {
  const accessibility = CHUNKS.find((c) => c.kind === 'handbook' && c.title.en === 'Accessibility Adaptations' && /seated/.test(c.text.en))!;
  const gentler = guideItem('discomfort', 'Gentler Practice');
  const seatedStart = getAllPractices().filter((p) => p.instructions?.[0]?.steps[0] && /^Sit\b/.test(localize(p.instructions[0].steps[0], 'en').value));
  const blocks: Block[] = [{ kind: 'text', title: gentler.title, text: gentler.text, quote: SOURCES.guide }];
  if (seatedStart.length) {
    blocks.push({ kind: 'list', ordered: false, title: PHRASES.seatedPractices, items: seatedStart.slice(0, 3).map((p) => item(both(p.title), both(p.instructions![0].steps[0]))), quote: SOURCES.practices });
  }
  return answer(
    { id: accessibility.id, source: accessibility.source, heading: accessibility.title, text: accessibility.text, quote: SOURCES.handbook, link: { href: accessibility.href, label: PHRASES.read(accessibility.title) } },
    blocks,
    [
      { href: gentler.chunk.href, label: PHRASES.read(gentler.title) },
      ...seatedStart.map((p) => ({ href: practiceHref(p), label: PHRASES.open(both(p.title)) })),
      { href: '/practices/restart-na-organite', label: PHRASES.open(both(getPracticeBySlug('restart-na-organite')!.title)) },
    ],
    [gentler.chunk.id],
  );
}

// ---------------------------------------------------------------------------
// A site page: what it says it is for (up to three of its own lines).

export function pageAnswer(page: SitePage): DocAnswer {
  const [first, ...rest] = page.facts;
  const blocks: Block[] = rest.slice(0, 2).map((f) => ({ kind: 'text', text: f, quote: SOURCES.page(page.title) }));
  if (page.id === 'feel-better-now') blocks.push({ kind: 'text', text: PHRASES.practicesSummary(getTopLevelPractices().length, names(getTopLevelPractices().map((p) => both(p.title)))) });
  if (page.id === 'free-videos') blocks.push({ kind: 'text', text: PHRASES.videosSummary(VIDEO_TITLES.length, names(quoted(VIDEO_TITLES.slice(0, 2)))) });
  if (page.dynamic) blocks.push({ kind: 'note', tone: 'info', text: PHRASES.dynamic });
  return answer(
    { id: `page:${page.id}:0`, source: `lib/i18n/dictionaries › ${page.id}`, heading: page.title, text: first, quote: SOURCES.page(page.title), link: { href: page.href, label: PHRASES.open(page.title) }, entity: `page:${page.id}` },
    blocks,
  );
}

// ---------------------------------------------------------------------------
// Comparison: each one in two sentences, side by side.

export function compareAnswer(items: { title: Text; text: Text; href: string; entity: string }[]): DocAnswer {
  const shown = items.slice(0, 3);
  const [a] = shown;
  return answer(
    { id: `compare:${shown.map((i) => i.entity).join('+')}`, source: 'compare', text: PHRASES.compareLead, link: { href: a.href, label: PHRASES.open(a.title) } },
    shown.map((i) => ({ kind: 'text' as const, title: i.title, text: firstSentences(i.text, 2), quote: SOURCES.page(i.title) })),
    shown.slice(1).map((i) => ({ href: i.href, label: PHRASES.open(i.title) })),
  );
}

// ---------------------------------------------------------------------------
// Suggestions when a name is only partly given

export function suggestionAnswer(items: { title: Text; href: string; entity: string }[]): DocAnswer {
  return answer(
    { id: `suggest:${items.map((i) => i.entity).join('+')}`, source: 'suggest', text: PHRASES.suggest, link: { href: items[0].href, label: PHRASES.open(items[0].title) } },
    [],
    items.slice(1).map((i) => ({ href: i.href, label: PHRASES.open(i.title) })),
  );
}

// A short question back when a word could mean several things and nothing
// else in the question says which ("Is it live?"): no guess, no link.
export function clarifyAnswer(text: Text): DocAnswer {
  return { passageId: 'clarify', source: 'clarify', text, link: { href: '', label: empty }, blocks: [], links: [], chunkIds: [] };
}

export function noMoreAnswer(previous: DocAnswer): DocAnswer {
  return { ...previous, passageId: `${previous.passageId}:more`, heading: undefined, text: PHRASES.noMore, blocks: [], chunkIds: [] };
}
