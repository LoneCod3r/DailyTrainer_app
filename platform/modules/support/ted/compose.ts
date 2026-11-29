// Ted's answers, composed from the knowledge base: published sentences quoted
// word for word, arranged by what the question asks for, with the pages they
// come from. The only words of Ted's own are the short connecting phrases in
// PHRASES (lead-ins and headings), never a fact.
//
// How an answer reads:
//   • the direct answer first — the instruction, the definition, the step —
//     under the title of what it is about, with no "From X:" preamble;
//   • then what follows from it, in the order a person would act on it;
//   • links last.
// Two voices, kept apart: Ted's own words (PHRASES) speak to the visitor in
// the informal "ти" (Bulgarian) and conversational English; the published
// content is quoted exactly as approved — the handbook and the practice pages
// in their own "Вие" — and every quote is marked with its source, so the
// change of voice reads as a quotation, never as Ted rewriting the source.
//
// LLM-ready seam: everything here takes retrieved evidence (chunks, practices,
// pages) and returns a structured DocAnswer. A different composer could take
// the same evidence; nothing upstream would change. Today it is deterministic
// and runs entirely in the browser — no model, API or paid service.
import { getAllPractices, getChildPractices, getHandbookSections, getPracticeBySlug, getPractitionerGuide, getTopLevelPractices } from '@/modules/kuko-way/service';
import { handbookSectionHref, START_HERE_SECTION_IDS, WHAT_TO_EXPECT_HREF } from '@/modules/kuko-way/handbook';
import { localize, type Practice } from '@/modules/kuko-way/types';
import { startHereSummaries } from '@/modules/kuko-way/content/start-here-summaries';
import { CHUNKS, LABELS, SITE_PAGES, VIDEO_TITLES, both, practiceHref, type Chunk, type SitePage } from './knowledge';
import { detectLanguage, excerpt, sentences, termsOf, type Text } from './text';

// ---------------------------------------------------------------------------
// Answer shape

export type Link = { href: string; label: Text };

// `quote`: the text is quoted from published content, verbatim; the value is
// the source's name, shown with it ("Наръчник за начинаещи"). Without it the
// text is Ted's own.
export type Block =
  | { kind: 'text'; title?: Text; text: Text; quote?: Text }
  | { kind: 'list'; ordered: boolean; title?: Text; items: Text[]; quote?: Text }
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
// Ted's own connecting words: Bulgarian in "ти", English conversational.

const q = (bgText: string, enText: string): Text => ({ bg: bgText, en: enText });

export const PHRASES = {
  read: (title: Text) => q(`Прочети „${title.bg}“`, `Read “${title.en}”`),
  open: (title: Text) => q(`Отвори „${title.bg}“`, `Open “${title.en}”`),
  steps: (part?: Text) => q(part ? `Стъпки (${part.bg}):` : 'Стъпки:', part ? `Steps (${part.en}):` : 'Steps:'),
  safetyGuide: q('Безопасност – по ръководството за практикуващи:', 'Safety – from the practitioner’s guide:'),
  handbookAdds: q('Наръчникът добавя:', 'The handbook adds:'),
  authority: q(
    'Където наръчникът казва друго, следвай ръководството за практикуващи – то е актуалната насока.',
    'Where the handbook says otherwise, follow the practitioner’s guide – it’s the current guidance.',
  ),
  careNow: q('Веднага:', 'Right away:'),
  careAfter: q('След това:', 'Afterwards:'),
  recommendLead: q('Тези практики работят точно с това:', 'These practices work with exactly this:'),
  recommendNote: q('Ползите са описани според оригиналната практика.', 'The benefits are described as in the original practice.'),
  practicesLead: (n: number) => q(`В сайта има ${n} практики:`, `There are ${n} practices on the site:`),
  organChildren: (title: Text) => q(`В „${title.bg}“ влизат:`, `“${title.en}” includes:`),
  videosLead: (n: number) => q(`В „Безплатни видеа“ има ${n} видеа от YouTube канала на KUKO WAY:`, `Free Videos has ${n} videos from the KUKO WAY YouTube channel:`),
  inThisChapter: q('В тази глава:', 'In this chapter:'),
  beginnerLead: (title: Text) =>
    q(
      `Започни от „Започни тук“ – там е пътят за начинаещи. После направи първата практика, „${title.bg}“, а след нея продължи със следващите практики.`,
      `Begin with Start Here – that’s the beginner’s path. Then do your first practice, “${title.en}”, and after it move on to the next practices.`,
    ),
  beginnerNow: (n: number) => q(`1. Сега – мини през „Започни тук“ (${n} кратки стъпки):`, `1. Now – go through Start Here (${n} short steps):`),
  beginnerThen: (title: Text) => q(`2. След това – първата практика, „${title.bg}“:`, `2. Then – your first practice, “${title.en}”:`),
  beginnerLater: q('3. По-късно – следващите практики:', '3. Later – the next practices:'),
  beginnerKeepInMind: q('Докато практикуваш – по ръководството за практикуващи:', 'While you practise – from the practitioner’s guide:'),
  beginnerHow: q('Как да правиш маневрите:', 'How to do the maneuvers:'),
  seatedPractices: q('Практики, чиито стъпки започват седнал:', 'Practices whose steps start seated:'),
  compareLead: q('Ето ги една до друга:', 'Here they are side by side:'),
  suggest: q('Имаш предвид някоя от тези?', 'Did you mean one of these?'),
  dynamic: q('Не виждам текущия списък оттук – страницата показва какво е публикувано в момента.', 'I can’t see the current list from here – the page shows what’s published right now.'),
  noMore: q('Нямам повече публикувана информация по тази тема.', 'I don’t have more published information on this topic.'),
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
const cut = (text: Text, max = 420): Text => ({ bg: excerpt(text.bg, max), en: excerpt(text.en, max) });
// The first n sentences.
const firstSentences = (text: Text, n: number): Text => ({ bg: sentences(text.bg).slice(0, n).join(' '), en: sentences(text.en).slice(0, n).join(' ') });
const item = (title: Text, text: Text): Text => q(`${title.bg} – ${text.bg}`, `${title.en} – ${text.en}`);

function addLink(links: Link[], link: Link) {
  if (!links.some((l) => l.href === link.href)) links.push(link);
}

function answer(
  main: { id: string; source: string; heading?: Text; text: Text; quote?: Text; link: Link; entity?: string },
  blocks: Block[] = [],
  extra: Link[] = [],
  chunkIds: string[] = [],
): DocAnswer {
  const links: Link[] = [];
  addLink(links, main.link);
  for (const l of extra) addLink(links, l);
  return {
    passageId: main.id,
    source: main.source,
    heading: main.heading,
    text: main.text,
    quote: main.quote,
    link: main.link,
    blocks,
    links,
    chunkIds: [main.id, ...chunkIds.filter((c) => c !== main.id)],
    entity: main.entity,
  };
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

// The guide's care list in two steps: what to do right away (its first four
// cards: rest, calm breathing, water, noticing) and afterwards (the rest).
function careLists(except?: string): Block[] {
  const cards = guideCards().filter((c) => c.id !== except);
  const now = cards.filter((c) => guideCards().indexOf(c) < 4);
  const after = cards.filter((c) => guideCards().indexOf(c) >= 4);
  return [
    ...(now.length ? [{ kind: 'list' as const, ordered: false, title: PHRASES.careNow, items: now.map((c) => item(c.title, c.text)), quote: SOURCES.guide }] : []),
    ...(after.length ? [{ kind: 'list' as const, ordered: false, title: PHRASES.careAfter, items: after.map((c) => item(c.title, c.text)), quote: SOURCES.guide }] : []),
  ];
}
const warningNote = (): Block => ({ kind: 'note', tone: 'safety', title: warningTitle(), text: guideWarning().text, quote: SOURCES.guide });

// A handbook paragraph by chapter id, sub-section (English title or null for
// the chapter's own paragraphs) and index.
function handbookParagraph(sectionId: string, subEn: string | null, index: number): Text {
  const section = getHandbookSections().find((s) => s.id === sectionId)!;
  const paragraphs = subEn === null ? section.paragraphs : section.subsections?.find((s) => s.title.en === subEn)?.paragraphs;
  const p = paragraphs?.[index];
  if (!p) throw new Error(`handbook paragraph missing: ${sectionId} › ${subEn} › ${index}`);
  return both(p);
}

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
    // The two languages have the same sentences, in the same order.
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
  // Judged in the question's language (the other language has the same
  // sentences in the same order), on loose stems ("бавни"/"бавно").
  const lang = detectLanguage(question, 'en');
  // The section's own heading words ("After the Practice") don't tell its
  // sentences apart.
  const heading = new Set(title ? [...termsOf(title.bg), ...termsOf(title.en)].map((t) => t.loose) : []);
  const qs = new Set(termsOf(question).map((t) => t.loose).filter((t) => !heading.has(t)));
  const score = (s: string) => new Set(termsOf(s).map((t) => t.loose).filter((t) => qs.has(t))).size;
  const ss = sentences(text[lang]);
  let best = 0;
  ss.forEach((s, i) => {
    if (score(s) > score(ss[best])) best = i;
  });
  // Only a later sentence that is clearly the answer, not one of the first two.
  const i = best >= 2 ? best : 0;
  const pick = (l: 'bg' | 'en') => sentences(text[l]).slice(i).join(' ') || text[l];
  return i === 0 || sentences(text.bg).length !== sentences(text.en).length ? text : { bg: pick('bg'), en: pick('en') };
}

// ---------------------------------------------------------------------------
// One passage (with supporting passages from other places)

// The main passage together with the rest of its sub-section (same chapter,
// same heading), in order, so the answer is the section and not a fragment.
function section(main: Chunk): { text: Text; ids: string[] } {
  if (main.kind !== 'handbook' && main.kind !== 'overview') return { text: main.text, ids: [main.id] };
  const parts = CHUNKS.filter((c) => c.kind === main.kind && c.entity === main.entity && c.title.en === main.title.en);
  return { text: join(parts.map((p) => p.text)), ids: parts.map((p) => p.id) };
}

export function passageAnswer(main: Chunk, supporting: Chunk[] = [], { whole = false, question = '' }: { whole?: boolean; question?: string } = {}): DocAnswer {
  const blocks: Block[] = [];
  const extra: Link[] = [];
  const grouped = whole ? section(main) : { text: main.text, ids: [main.id] };
  // A care card from the guide is one line: the rest of the care list
  // belongs with it.
  if (main.kind === 'guide' && main.href.endsWith('#discomfort') && !/112/.test(main.text.bg)) {
    blocks.push(...careLists(main.id));
  }
  for (const s of supporting) {
    blocks.push({ kind: 'text', title: s.title, text: cut(s.text, 320), quote: sourceOf(s) });
    extra.push({ href: s.href, label: PHRASES.read(s.title) });
  }
  // A practice's own safety note never gets lost.
  for (const c of [main, ...supporting]) {
    const note = c.kind !== 'practice-safety' && c.entity.startsWith('practice:') ? CHUNKS.find((x) => x.kind === 'practice-safety' && x.entity === c.entity) : undefined;
    if (note && !blocks.some((b) => b.kind === 'note' && b.text.en === note.text.en)) {
      blocks.push({ kind: 'note', tone: 'safety', title: LABELS.important, text: note.text, quote: sourceOf(note) });
    }
  }
  if ([main, ...supporting].some((c) => c.safety)) addLink(extra, discomfortLink);
  return answer(
    { id: main.id, source: main.source, heading: main.title, text: cut(fromBest(grouped.text, question, main.title), whole ? 700 : 420), quote: sourceOf(main), link: { href: main.href, label: PHRASES.read(main.title) }, entity: main.entity },
    blocks,
    extra,
    [...grouped.ids, ...supporting.map((s) => s.id)],
  );
}

// ---------------------------------------------------------------------------
// A handbook chapter: its own text, or what each of its sections says. "What
// to Expect" leads with the practitioner's guide, as its page does.

export function chapterAnswer(sectionId: string): DocAnswer {
  const s = getHandbookSections().find((x) => x.id === sectionId)!;
  const title = both(s.title);
  const href = handbookSectionHref(s);
  const blocks: Block[] = [];
  const ids: string[] = [];
  let lead: Text = q('', '');
  let heading = title;
  if (sectionId === 'what-to-expect') {
    const intro = getPractitionerGuide().find((g) => g.id === 'introduction')!;
    heading = both(intro.title);
    lead = join((intro.paragraphs ?? []).slice(1, 3).map(both));
  } else if (s.paragraphs?.length && !s.paragraphs.every((p) => p.list)) {
    lead = cut(join(s.paragraphs.map(both)), 700);
  } else if (s.paragraphs?.length) {
    blocks.push({ kind: 'list', ordered: false, items: s.paragraphs.map((p) => both(p)), quote: SOURCES.handbook });
  }
  if (s.subsections?.length) {
    blocks.push({
      kind: 'list',
      ordered: false,
      title: PHRASES.inThisChapter,
      items: s.subsections.map((sub) => item(both(sub.title), firstSentences(both(sub.paragraphs[0]), 1))),
      quote: SOURCES.handbook,
    });
  }
  if (sectionId === 'what-to-expect') {
    const signals = guideItem('physical', 'Paying Attention to Your Body’s Signals');
    blocks.push({ kind: 'note', tone: 'safety', title: PHRASES.safetyGuide, text: signals.text, quote: SOURCES.guide });
    blocks.push({ kind: 'note', tone: 'info', text: PHRASES.authority });
    ids.push(signals.chunk.id);
  }
  const leadQuote = sectionId === 'what-to-expect' ? SOURCES.guide : SOURCES.handbook;
  const links: Link[] = sectionId === 'what-to-expect' ? [discomfortLink] : [];
  return answer({ id: `chapter:${sectionId}`, source: `content/start-here.ts › ${sectionId}`, heading, text: lead, quote: lead.en ? leadQuote : undefined, link: { href, label: PHRASES.read(title) }, entity: `chapter:${sectionId}` }, blocks, links, ids);
}

// ---------------------------------------------------------------------------
// A practice: what it is (overview), how to do it, what it's good for, or
// whether it's safe — always with its own safety note.

export type PracticeFocus = 'overview' | 'howto' | 'benefits' | 'safety';

export function practiceAnswer(practice: Practice, focus: PracticeFocus): DocAnswer {
  const title = both(practice.title);
  const intro = (practice.intro ?? []).map(both);
  const blocks: Block[] = [];
  const ids: string[] = [];
  const children = getChildPractices(practice);
  const src = SOURCES.practice(title);
  // How-to: one or two sentences of context, then the steps.
  const lead = intro.length ? (focus === 'howto' ? firstSentences(intro[0], 2) : cut(intro[0], 420)) : q('', '');

  if (focus === 'overview' && intro.length > 1) blocks.push({ kind: 'text', text: cut(intro[1], 360), quote: src });
  if (focus !== 'howto' && practice.benefits?.length) {
    blocks.push({ kind: 'list', ordered: false, title: LABELS.benefits, items: practice.benefits.map(both), quote: src });
    ids.push(`practice:${practice.slug}:benefits`);
  }
  if (focus === 'howto') {
    (practice.instructions ?? []).forEach((group, g) => {
      blocks.push({ kind: 'list', ordered: true, title: PHRASES.steps(group.label ? both(group.label) : undefined), items: group.steps.map(both), quote: src });
      ids.push(`practice:${practice.slug}:steps:${g}`);
    });
  }
  if (children.length) {
    blocks.push({
      kind: 'list',
      ordered: false,
      title: PHRASES.organChildren(title),
      items: children.map((c) => (c.intro?.[0] ? item(both(c.title), firstSentences(both(c.intro[0]), 1)) : both(c.title))),
      quote: SOURCES.practices,
    });
  }
  if (practice.safetyNote) {
    blocks.push({ kind: 'note', tone: 'safety', title: LABELS.important, text: both(practice.safetyNote), quote: src });
    ids.push(`practice:${practice.slug}:safety`);
  }
  // A practice's parent safety note applies to its parts (Organ Reset).
  const parent = practice.parentId ? getAllPractices().find((p) => p.id === practice.parentId) : undefined;
  if (parent?.safetyNote) blocks.push({ kind: 'note', tone: 'safety', title: q(`${LABELS.important.bg} – „${both(parent.title).bg}“`, `${LABELS.important.en} – “${both(parent.title).en}”`), text: both(parent.safetyNote), quote: SOURCES.practice(both(parent.title)) });
  if (focus === 'safety' || focus === 'howto') {
    const signals = guideItem('physical', 'Paying Attention to Your Body’s Signals');
    blocks.push({ kind: 'note', tone: 'safety', title: PHRASES.safetyGuide, text: signals.text, quote: SOURCES.guide });
    ids.push(signals.chunk.id);
  }
  const extra: Link[] = children.map((c) => ({ href: practiceHref(c), label: PHRASES.open(both(c.title)) }));
  if (parent) extra.push({ href: practiceHref(parent), label: PHRASES.open(both(parent.title)) });
  extra.push(discomfortLink);
  return answer(
    {
      id: `practice:${practice.slug}:${intro.length ? 'intro:0' : 'title'}`,
      source: `content/practices.ts › ${practice.id}`,
      heading: title,
      text: lead,
      quote: lead.en ? src : undefined,
      link: { href: practiceHref(practice), label: PHRASES.read(title) },
      entity: `practice:${practice.id}`,
    },
    blocks,
    extra,
    ids,
  );
}

// ---------------------------------------------------------------------------
// Recommendations: practices whose own description matches the question

export function recommendAnswer(matches: { practice: Practice; text: Text }[]): DocAnswer {
  const first = matches[0].practice;
  return answer(
    { id: `practice:${first.slug}:recommend`, source: 'content/practices.ts', text: PHRASES.recommendLead, link: { href: practiceHref(first), label: PHRASES.open(both(first.title)) } },
    [
      { kind: 'list', ordered: false, items: matches.map((m) => item(both(m.practice.title), m.text)), quote: SOURCES.practices },
      { kind: 'text', text: PHRASES.recommendNote },
      { kind: 'note', tone: 'info', text: LABELS.disclaimerNote, quote: SOURCES.page(SITE_PAGES.find((p) => p.id === 'practice')!.title) },
    ],
    [...matches.slice(1).map((m) => ({ href: practiceHref(m.practice), label: PHRASES.open(both(m.practice.title)) })), discomfortLink],
    matches.map((m) => `practice:${m.practice.slug}`),
  );
}

export function recommendSentence(text: Text, question: string): Text {
  return { bg: bestSentence(text.bg, question), en: bestSentence(text.en, question) };
}

// ---------------------------------------------------------------------------
// Lists

export function practicesListAnswer(): DocAnswer {
  const items = getTopLevelPractices().map((p) => {
    const kids = getChildPractices(p);
    const title = both(p.title);
    if (!kids.length) return title;
    return q(`${title.bg} (${kids.map((k) => both(k.title).bg).join(', ')})`, `${title.en} (${kids.map((k) => both(k.title).en).join(', ')})`);
  });
  return answer(
    {
      id: 'list:practices',
      source: 'content/practices.ts',
      text: PHRASES.practicesLead(getAllPractices().filter((p) => p.instructions?.length).length),
      link: { href: '/practices/library', label: PHRASES.open(SITE_PAGES.find((p) => p.id === 'library')!.title) },
    },
    [{ kind: 'list', ordered: false, items, quote: SOURCES.page(SITE_PAGES.find((p) => p.id === 'library')!.title) }],
    [{ href: '/practices/feel-better-now', label: PHRASES.open(SITE_PAGES.find((p) => p.id === 'feel-better-now')!.title) }],
  );
}

export function videosAnswer(): DocAnswer {
  const page = SITE_PAGES.find((p) => p.id === 'free-videos')!;
  return answer(
    { id: 'list:videos', source: 'content/free-videos.ts', text: PHRASES.videosLead(VIDEO_TITLES.length), link: { href: page.href, label: PHRASES.open(page.title) } },
    [{ kind: 'list', ordered: false, items: VIDEO_TITLES, quote: SOURCES.page(page.title) }],
  );
}

// ---------------------------------------------------------------------------
// The beginner's path — the mandatory acceptance question. The site's own
// sequence, in order: 1. now: Start Here, its six steps (each with the
// site's summary); 2. then: the first practice, Body Scan #1 (its baseline,
// its steps, and the guide's rule for while you practise); 3. later: the next
// practices (the handbook's first three maneuvers and how to do them). Ted
// says what to do when; everything else is quoted, with its source.

export function beginnerAnswer(): DocAnswer {
  const scan = getPracticeBySlug('body-scan-1')!;
  const scanTitle = both(scan.title);
  const sections = getHandbookSections();
  const chapters = START_HERE_SECTION_IDS.map((id) => sections.find((s) => s.id === id)!);
  const limits = guideItem('physical', 'Respecting Your Own Limits');
  const signals = guideItem('physical', 'Paying Attention to Your Body’s Signals');
  const evolution = sections.find((s) => s.id === 'evolution-of-training')!;
  const firstThree = ['plazgane-po-nebtseto', 'palno-usukvane', 'antigravitatsiya'].map((slug) => getPracticeBySlug(slug)!);
  const nextStep = handbookParagraph('evolution-of-training', null, 1);
  const startHere = SITE_PAGES.find((p) => p.id === 'start-here')!;
  const blocks: Block[] = [
    // 1. Now: Start Here, step by step, in the site's own summaries.
    {
      kind: 'list',
      ordered: true,
      title: PHRASES.beginnerNow(chapters.length),
      items: chapters.map((c) => item(both(c.title), both(startHereSummaries[c.id as (typeof START_HERE_SECTION_IDS)[number]]))),
      quote: SOURCES.startHere,
    },
    // 2. Then: Body Scan #1 — its baseline and intention (the first paragraph
    // and the first two sentences of the second), and its steps.
    { kind: 'text', title: PHRASES.beginnerThen(scanTitle), text: join([both(scan.intro![0]), firstSentences(both(scan.intro![1]), 2)]), quote: SOURCES.practice(scanTitle) },
    { kind: 'list', ordered: true, title: PHRASES.steps(), items: scan.instructions![0].steps.map(both), quote: SOURCES.practice(scanTitle) },
    // "Practise without pushing through pain or forcing the movement." and
    // the stop rule.
    {
      kind: 'note',
      tone: 'safety',
      title: PHRASES.beginnerKeepInMind,
      text: join([q(sentences(limits.text.bg).slice(-1)[0], sentences(limits.text.en).slice(-1)[0]), signals.text]),
      quote: SOURCES.guide,
    },
    // 3. Later: "The first three — Palate Swipe, Totally Twisted, and
    // Antigravity — form an approximately 15-minute reset for tension." and
    // its purpose; how to do the maneuvers.
    { kind: 'text', title: PHRASES.beginnerLater, text: q(sentences(nextStep.bg).slice(1, 3).join(' '), sentences(nextStep.en).slice(1, 3).join(' ')), quote: SOURCES.handbook },
    {
      kind: 'list',
      ordered: false,
      title: PHRASES.beginnerHow,
      items: [
        handbookParagraph('fascia-fundamentals', 'Move Slowly', 1),
        firstSentences(handbookParagraph('fascia-fundamentals', 'Walking', 0), 1),
        firstSentences(handbookParagraph('fascia-fundamentals', 'Observation', 0), 1),
      ],
      quote: SOURCES.handbook,
    },
  ];
  return answer(
    {
      id: 'beginner',
      source: 'content/start-here.ts + content/start-here-summaries.ts + content/practices.ts + content/practitioner-guide.ts',
      text: PHRASES.beginnerLead(scanTitle),
      link: { href: startHere.href, label: PHRASES.open(startHere.title) },
    },
    blocks,
    [
      { href: practiceHref(scan), label: PHRASES.open(scanTitle) },
      ...firstThree.map((p) => ({ href: practiceHref(p), label: PHRASES.open(both(p.title)) })),
      { href: `${WHAT_TO_EXPECT_HREF}#physical`, label: PHRASES.read(both(getPractitionerGuide().find((s) => s.id === 'physical')!.title)) },
      { href: handbookSectionHref(evolution), label: PHRASES.read(both(evolution.title)) },
    ],
    [limits.chunk.id, signals.chunk.id],
  );
}

// ---------------------------------------------------------------------------
// Safety and what to expect: the guide's instruction is the answer (current
// guidance), then the care steps — right away, afterwards — then only what
// the handbook adds that hasn't been said, and the emergency note.

export function safetyAnswer(options: { guide: Chunk[]; handbook: Chunk[]; cards: boolean; emergency: boolean; about?: RegExp[] }): DocAnswer {
  const blocks: Block[] = [];
  const ids: string[] = [];
  const warning = guideWarning();
  const [main, ...moreGuide] = options.guide;
  const shown: Text[] = [];
  if (main) shown.push(main.text);
  if (options.emergency && main && main.id !== warning.id) {
    blocks.push(warningNote());
    shown.push(warning.text);
    ids.push(warning.id);
  }
  for (const g of moreGuide) {
    blocks.push({ kind: 'text', title: g.title, text: g.text, quote: SOURCES.guide });
    shown.push(g.text);
    ids.push(g.id);
  }
  if (options.cards) {
    blocks.push(...careLists(main?.id));
    shown.push(...guideCards().map((c) => c.text));
    ids.push(...guideCards().map((c) => c.id));
  }
  const handbook = options.handbook.map((h) => ({ chunk: h, text: newSentences(h.text, shown, options.about) })).filter((h) => h.text.en.trim());
  for (const h of handbook) {
    blocks.push({ kind: 'text', title: PHRASES.handbookAdds, text: h.text, quote: sourceOf(h.chunk) });
    ids.push(h.chunk.id);
  }
  if (handbook.length) blocks.push({ kind: 'note', tone: 'info', text: PHRASES.authority });
  if (!options.emergency && (!main || main.id !== warning.id) && (options.cards || main?.safety)) {
    blocks.push(warningNote());
    ids.push(warning.id);
  }
  const extra: Link[] = [discomfortLink, ...handbook.map((h) => ({ href: h.chunk.href, label: PHRASES.read(h.chunk.title) }))];
  for (const g of moreGuide) extra.push({ href: g.href, label: PHRASES.read(g.title) });
  // "What should I do if I feel discomfort?": the care list is the answer,
  // under the guide's own heading.
  if (!main) {
    const care = careSection();
    const first = guideCards()[0];
    return answer(
      { id: first.id, source: first.source, heading: both(care.title), text: q('', ''), link: { href: discomfortLink.href, label: PHRASES.read(both(care.title)) }, entity: first.entity },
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
  const next = CHUNKS.find((c) => c.kind === 'handbook' && c.title.en === 'Accessibility Adaptations' && c.id !== accessibility.id);
  const gentler = guideItem('discomfort', 'Gentler Practice');
  const seatedStart = getAllPractices().filter((p) => p.instructions?.[0]?.steps[0] && /^Sit\b/.test(localize(p.instructions[0].steps[0], 'en').value));
  const blocks: Block[] = [];
  if (next) blocks.push({ kind: 'text', text: next.text, quote: SOURCES.handbook });
  blocks.push({ kind: 'text', title: gentler.title, text: gentler.text, quote: SOURCES.guide });
  if (seatedStart.length) {
    blocks.push({
      kind: 'list',
      ordered: false,
      title: PHRASES.seatedPractices,
      items: seatedStart.map((p) => item(both(p.title), both(p.instructions![0].steps[0]))),
      quote: SOURCES.practices,
    });
  }
  return answer(
    { id: accessibility.id, source: accessibility.source, heading: accessibility.title, text: accessibility.text, quote: SOURCES.handbook, link: { href: accessibility.href, label: PHRASES.read(accessibility.title) } },
    blocks,
    [
      { href: gentler.chunk.href, label: PHRASES.read(gentler.title) },
      ...seatedStart.map((p) => ({ href: practiceHref(p), label: PHRASES.open(both(p.title)) })),
      { href: '/practices/restart-na-organite', label: PHRASES.open(both(getPracticeBySlug('restart-na-organite')!.title)) },
    ],
    [next?.id ?? '', gentler.chunk.id].filter(Boolean),
  );
}

// ---------------------------------------------------------------------------
// A site page

export function pageAnswer(page: SitePage): DocAnswer {
  const [first, ...rest] = page.facts;
  const blocks: Block[] = rest.map((f) => ({ kind: 'text', text: f, quote: SOURCES.page(page.title) }));
  if (page.id === 'feel-better-now') blocks.push({ kind: 'list', ordered: false, items: getTopLevelPractices().map((p) => both(p.title)), quote: SOURCES.page(page.title) });
  if (page.id === 'free-videos') blocks.push({ kind: 'list', ordered: false, items: VIDEO_TITLES, quote: SOURCES.page(page.title) });
  if (page.dynamic) blocks.push({ kind: 'note', tone: 'info', text: PHRASES.dynamic });
  return answer(
    { id: `page:${page.id}:0`, source: `lib/i18n/dictionaries › ${page.id}`, heading: page.title, text: first, quote: SOURCES.page(page.title), link: { href: page.href, label: PHRASES.open(page.title) }, entity: `page:${page.id}` },
    blocks,
  );
}

// ---------------------------------------------------------------------------
// Comparison of two practices or pages

export function compareAnswer(items: { title: Text; text: Text; href: string; entity: string }[]): DocAnswer {
  const [a] = items;
  return answer(
    { id: `compare:${items.map((i) => i.entity).join('+')}`, source: 'compare', text: PHRASES.compareLead, link: { href: a.href, label: PHRASES.open(a.title) } },
    items.map((i) => ({ kind: 'text' as const, title: i.title, text: i.text, quote: SOURCES.page(i.title) })),
    items.slice(1).map((i) => ({ href: i.href, label: PHRASES.open(i.title) })),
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

export function noMoreAnswer(previous: DocAnswer): DocAnswer {
  return { ...previous, passageId: `${previous.passageId}:more`, heading: undefined, text: PHRASES.noMore, blocks: [], chunkIds: [] };
}
