// Ted's answer pipeline: the fixed FAQ about the site (faq.ts) first, then
// the KUKO WAY knowledge base (ted/), which composes a substantive answer from
// the published content — word for word, with the pages it comes from.
// Deterministic, in the browser: no AI model, API, external index or paid
// service, and nothing the visitor types is sent anywhere.
//
//   question ─▶ FAQ match ─▶ guards (programs, prices, health claims)
//            ─▶ intent, symptoms, named practice/page, follow-up context
//            ─▶ retrieval (ted/search.ts) ─▶ composition (ted/compose.ts)
//
// LLM-ready: the knowledge base, the search and the composer are separate
// modules with plain data between them (chunks in, DocAnswer out), so a
// different composer could be added later without touching the rest. None is
// used: Ted stays free and private.
//
// Loaded lazily by SupportChat (dynamic import), so this content is only
// downloaded when the chat is opened.
import { getAllPractices } from '@/modules/kuko-way/service';
import { CHUNKS, SITE_PAGES, both, type Chunk } from './ted/knowledge';
import {
  GUIDE,
  aspectAnswer,
  beginnerAnswer,
  chapterAnswer,
  compareAnswer,
  expectAnswer,
  noMoreAnswer,
  clarifyAnswer,
  PHRASES,
  pageAnswer,
  passageAnswer,
  practiceAnswer,
  practicesListAnswer,
  recommendAnswer,
  recommendSentence,
  safetyAnswer,
  seatedAnswer,
  suggestionAnswer,
  videosAnswer,
  type DocAnswer as ComposedAnswer,
  type PracticeFocus,
} from './ted/compose';
import { asksWhatToDo, detectConcepts, detectIntent, expectQuestion, isFollowUp, requestedLanguage, type Concept, type Intent } from './ted/intent';
import { GENERIC, entityById, findEntities, rank, searchReliable, unknownTerms, type Entity, type Hit as RankedHit } from './ted/search';
import { applySynonyms, termsOf, type Lang, type Text } from './ted/text';
import { DOC_OVERRIDABLE_IDS, FAQ, matchFaq, type FaqEntry } from './faq';

export type DocAnswer = ComposedAnswer;
export type { Block, Link } from './ted/compose';

// One quotable passage (a knowledge-base chunk), as tests and tools see it.
export type Passage = Chunk;
export const PASSAGES: Passage[] = CHUNKS;

// What the conversation remembers between questions, so follow-ups ("How
// do I do it?", „А стъпките?“, "Tell me more") know what they refer to.
export type TedContext = {
  question: string;
  entity?: string;
  chunkIds: string[];
  doc: DocAnswer | null;
};

// entry: a FAQ answer; doc: a composed answer from the content; both may be
// set (a FAQ answer enriched with the substance behind it). Both null: the
// usual fallback, which says honestly that Ted didn't understand.
export type TedAnswer = { entry: FaqEntry | null; doc: DocAnswer | null; context?: TedContext; lang?: Lang };

// ---------------------------------------------------------------------------
// Compatibility: the single best passage, as the earlier search returned it.

export type Hit = { passage: Passage; score: number; strong: boolean; full: boolean };

export function searchDocs(question: string): Hit | null {
  const top = searchReliable(question)[0];
  return top ? { passage: top.chunk, score: top.score, strong: top.strong, full: top.full } : null;
}

export function toDocAnswer(passage: Passage): DocAnswer {
  return passageAnswer(passage);
}

// ---------------------------------------------------------------------------
// Guards kept from the FAQ era

// Questions asking whether the practice cures or treats something get the
// FAQ's medical answer (the site's disclaimer), never a quoted benefit.
const HEALTH_CLAIM = ['cure', 'cures', 'cured', 'heal ', 'heals', 'healing', 'treat ', 'treats', 'disease', 'illness', 'лекува', 'излекув', 'болест', 'заболяван'];

// Programs and money are never answered from the content: programs point to
// the Programs page (FAQ "programs"), and price, discount or subscription
// questions get the FAQ's catalog-driven pricing answer, with its current
// flag behaviour.
const MONEY_TERMS = ['discount', 'subscription', 'subscribe', 'membership', 'checkout', 'check out', 'coupon', 'promo', 'отстъпк', 'абонамент', 'членств', 'промо', 'купон'];

const normalized = (question: string) => ` ${question.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const hasAny = (question: string, words: string[]) => {
  const text = normalized(question);
  return words.some((k) => text.includes(` ${k}`));
};

// "Reset" alone is not a program: the handbook's first three maneuvers form
// a "15-minute reset for tension". A question is about the Reset Programs
// only when it says "program", or names a reset with a day count.
const DAY_COUNT = / (?:\d+|one|three|seven|twenty eight|един|три|седем|двадесет и осем) (?:day|days|днев\S*|дни|ден) | еднодн\S* | day reset | reset program /u;
const RESET_WORDS = ['reset', 'ресет', 'рестарт'];
const PRACTICE_CONTEXT = ['tension', 'напрежени', 'minute', 'минут', 'practice', 'practise', 'практик', 'maneuver', 'маневр'];

function isProgramQuestion(question: string): boolean {
  if (hasAny(question, ['program', 'програм'])) return true;
  return hasAny(question, RESET_WORDS) && DAY_COUNT.test(normalized(question));
}

function setsAsideProgramMatch(entry: FaqEntry, question: string): boolean {
  if (isProgramQuestion(question)) return false;
  if (entry.id === 'programs') return true;
  return ['chooseProgram', 'difference'].includes(entry.id) && hasAny(question, RESET_WORDS) && hasAny(question, PRACTICE_CONTEXT);
}

const isHealthClaim = (question: string) => hasAny(question, HEALTH_CLAIM);

// The guide is titled "…Journey Back to Yourself" („…по пътя към себе си“);
// the FAQ's Journey keywords would send that title to the Journey page.
const GUIDE_TITLE_WORDS = ['back to yourself', 'към себе си'];
const namesTheGuide = (entry: FaqEntry, question: string) => entry.id === 'journey' && hasAny(question, GUIDE_TITLE_WORDS);

// Organ Reset ("Рестарт на органите") names a reset but is a practice.
const namesOrganReset = (question: string) => hasAny(question, ['organ', 'орган']);

// ---------------------------------------------------------------------------
// Composition by question type

const practiceOf = (entity: Entity) => getAllPractices().find((p) => `practice:${p.id}` === entity.id)!;

function focusFor(intent: Intent, concepts: Concept[]): PracticeFocus {
  if (intent === 'howto') return 'howto';
  if (intent === 'benefits') return 'benefits';
  if (intent === 'safety' || concepts.some((c) => c !== 'seated')) return 'safety';
  return 'overview';
}

// How each concept is worded in the content itself.
const CONCEPT_TEXT: Partial<Record<Concept, RegExp>> = {
  pain: /болк|\bpain/i,
  nausea: /гаден|nausea/i,
  dizzy: /замайв|dizz/i,
  sweating: /изпот|sweat/i,
  numbness: /изтръп|numb/i,
  emotions: /емоци|emotion|сълз|tears/i,
  tiredness: /умор|fatigue|tired/i,
  breathHold: /задърж|\bhold/i,
  discomfort: /дискомфорт|discomfort/i,
  severe: /припад|faint/i,
};

const SYMPTOMS: Concept[] = ['pain', 'nausea', 'dizzy', 'sweating', 'numbness', 'severe', 'emotions', 'tiredness', 'discomfort', 'breathHold'];

// The guide's own wording leads (current guidance); the handbook's passage on
// the same thing follows, with the note that the guide applies where they
// differ. Severe symptoms lead with the emergency note (112).
function safetyFor(question: string, concepts: Concept[]): DocAnswer {
  const guide: Chunk[] = [];
  const add = (c: Chunk) => {
    if (!guide.some((g) => g.id === c.id)) guide.push(c);
  };
  const severe = concepts.includes('severe');
  const discomfortOnly = concepts.length === 1 && concepts[0] === 'discomfort';
  if (severe) add(GUIDE.warning());
  if (concepts.some((c) => ['pain', 'nausea', 'dizzy', 'sweating', 'numbness'].includes(c)) || severe) add(GUIDE.item('physical', 'Paying Attention to Your Body’s Signals').chunk);
  if (concepts.includes('pain')) add(GUIDE.item('physical', 'Respecting Your Own Limits').chunk);
  if (concepts.includes('emotions')) {
    add(GUIDE.item('emotional', 'Space for the Experience').chunk);
    add(GUIDE.item('emotional', 'Support When You Need It').chunk);
  }
  if (concepts.includes('tiredness')) {
    add(GUIDE.item('physical', 'Individual Body Responses').chunk);
    add(GUIDE.item('discomfort', 'Recovery').chunk);
  }
  if (concepts.includes('breathHold')) add(GUIDE.item('discomfort', 'Calm Breathing').chunk);
  if (guide.length === 0 && !discomfortOnly) add(GUIDE.warning());

  // The handbook's own passage on it, when one clearly matches.
  const named = concepts.map((c) => CONCEPT_TEXT[c]).filter((re): re is RegExp => re !== undefined);
  // Only from the handbook's practical chapters: a story that mentions pain
  // (Garry Lineham's) is not guidance about pain.
  const SAFETY_CHAPTERS = ['chapter:getting-started-tips', 'chapter:what-to-expect'];
  const handbook = rank(question, { filter: (c) => c.kind === 'handbook' && SAFETY_CHAPTERS.includes(c.entity) && named.some((re) => re.test(c.text.bg) || re.test(c.text.en)) })
    .filter((h) => h.coverage >= 0.3)
    .slice(0, 1)
    .map((h) => h.chunk);
  const cards = discomfortOnly || asksWhatToDo(question) || concepts.includes('breathHold');
  return safetyAnswer({ guide, handbook, cards, emergency: severe, about: named });
}

// Practices whose own intro, benefits or safety note describe what the
// question asks about ("neck", „врат“, "stress"), best first, at most four.
function recommendFor(question: string): DocAnswer | null {
  // Words the content never uses ("desk", „бюро“) can't match a practice:
  // they are left out of the scoring instead of diluting it.
  const unknown = new Set(unknownTerms(question));
  const content = stripCues(question)
    .split(' ')
    .filter((w) => !unknown.has(w))
    .join(' ');
  const specific = termsOf(content).filter((t) => !GENERIC.has(t.stem) && !GENERIC.has(t.loose));
  if (specific.length === 0) return null;
  const hits = rank(content, { filter: (c) => c.entity.startsWith('practice:') && ['practice-intro', 'practice-benefits'].includes(c.kind) });
  const best = new Map<string, RankedHit>();
  for (const h of hits) if (h.coverage >= 0.3 && !best.has(h.chunk.entity)) best.set(h.chunk.entity, h);
  const top = [...best.values()];
  if (top.length === 0) return null;
  const cutoff = top[0].score * 0.5;
  const practices = getAllPractices();
  const matches = top
    .filter((h) => h.score >= cutoff)
    .slice(0, 4)
    .map((h) => ({ practice: practices.find((p) => `practice:${p.id}` === h.chunk.entity)!, text: recommendSentence(h.chunk.text, content) }));
  return recommendAnswer(matches);
}

const CUES = [
  'which practice', 'what practice', 'which maneuver', 'what maneuver', 'which exercise', 'what exercise', 'recommend', 'best for',
  'something for', 'anything for', 'is there a practice', 'is there something', 'what can i do for', 'what helps', 'what can help',
  'helps with', 'help with', 'good for', 'коя практика', 'каква практика', 'коя маневра', 'кое упражнение', 'какво упражнение',
  'препоръч', 'какво да направя за', 'нещо за', 'има ли практика', 'има ли нещо', 'какво помага', 'кои практики помагат',
  'кои практики са за', 'помага', 'помагат', 'полезн',
];
function stripCues(question: string): string {
  let n = applySynonyms(question);
  for (const cue of CUES) n = n.split(` ${cue}`).join(' ');
  return n;
}

function compareItem(entity: Entity): { title: Text; text: Text; href: string; entity: string } {
  if (entity.kind === 'practice') {
    const p = practiceOf(entity);
    const intro = p.intro?.[0] ? both(p.intro[0]) : { bg: '', en: '' };
    const first = (s: string) => s.match(/[^.!?…]+[.!?…]+/)?.[0]?.trim() ?? s;
    const benefit = p.benefits?.[0] ? both(p.benefits[0]) : null;
    return {
      title: entity.title,
      href: entity.href,
      entity: entity.id,
      text: { bg: [first(intro.bg), benefit?.bg].filter(Boolean).join(' '), en: [first(intro.en), benefit?.en].filter(Boolean).join(' ') },
    };
  }
  const page = SITE_PAGES.find((p) => `page:${p.id}` === entity.id)!;
  return { title: page.title, href: page.href, entity: entity.id, text: page.facts[0] };
}

// "Tell me more": the next passages on the same question that weren't shown,
// or, for a practice, the part not yet given (steps, then benefits).
function continuation(ctx: TedContext): DocAnswer {
  const entity = ctx.entity ? entityById(ctx.entity) : undefined;
  if (entity?.kind === 'practice') {
    const p = practiceOf(entity);
    const shownSteps = ctx.chunkIds.some((id) => id.includes(':steps:'));
    if (!shownSteps && p.instructions?.length) return practiceAnswer(p, 'howto', { followUp: true });
    if (!ctx.chunkIds.some((id) => id.endsWith(':benefits')) && p.benefits?.length) return practiceAnswer(p, 'benefits', { followUp: true });
  }
  const shown = new Set(ctx.chunkIds);
  const next = rank(ctx.question)
    .filter((h) => !shown.has(h.chunk.id) && h.coverage >= 0.4 && h.chunk.kind !== 'practice-steps')
    .slice(0, 3)
    .map((h) => h.chunk);
  if (next.length === 0) return noMoreAnswer(ctx.doc ?? practicesListAnswer());
  return passageAnswer(next[0], next.slice(1));
}

// Supporting passages: other places that also answer the question well, from
// a different page or section than the main one — and that answer a part of
// the question the passages already chosen don't ("drink" in "what should I
// drink after practice", not just "water" again).
function supportingFor(hits: RankedHit[], main: RankedHit, question: string): Chunk[] {
  const asked = new Set(termsOf(question).filter((t) => !GENERIC.has(t.stem)).map((t) => t.stem));
  // The passages' own words (synonyms would make "water" count as "drink").
  const covered = (c: Chunk) =>
    new Set([...termsOf(`${c.title.en} ${c.text.en}`, { synonyms: false }), ...termsOf(`${c.title.bg} ${c.text.bg}`, { synonyms: false })].map((t) => t.stem).filter((s) => asked.has(s)));
  const answered = covered(main.chunk);
  const out: Chunk[] = [];
  for (const h of hits.slice(1)) {
    if (out.length >= 2) break;
    if (h.chunk.kind === 'practice-steps' || h.chunk.id === main.chunk.id) continue;
    if (h.chunk.entity === main.chunk.entity && h.chunk.title.en === main.chunk.title.en) continue;
    if (out.some((o) => o.entity === h.chunk.entity)) continue;
    if (h.score < main.score * 0.55 || h.coverage < 0.6) continue;
    if (h.chunk.kind === 'page' || h.chunk.kind === 'summary') continue;
    const adds = [...covered(h.chunk)].filter((s) => !answered.has(s));
    if (adds.length === 0) continue;
    adds.forEach((s) => answered.add(s));
    out.push(h.chunk);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Ted's answer

// The FAQ answers that a composed answer may replace when the question is
// more specific than they are (a named practice, a symptom, an exact title),
// or enrich with the substance behind them.
const OVERRIDABLE = DOC_OVERRIDABLE_IDS;
const WHAT_QUESTION = [' what are', ' what is', ' какво представляв', ' какви са', ' какво са', ' какво е'];

// The question names a heading word for word ("Support When You Need It",
// „Движете се бавно“): that section answers, even over a FAQ keyword in the
// heading ("support").
function namedHeading(question: string): Chunk | undefined {
  const q = normalized(question);
  const qTerms = new Set(termsOf(question).map((t) => t.loose));
  let best: Chunk | undefined;
  for (const c of CHUNKS) {
    if (c.kind !== 'guide' && c.kind !== 'handbook') continue;
    for (const title of [c.title.bg, c.title.en]) {
      const t = normalized(title);
      if (!q.includes(t)) continue;
      // A heading of question words only ("What Is KUKO WAY?") is left to the FAQ.
      const own = new Set(termsOf(title).map((x) => x.loose));
      if (own.size === 0) continue;
      // The question is the heading and nothing more of its own ("Как се диша
      // по време на практиката?" is about breathing, "I cried during the
      // practice" about crying).
      const extra = [...qTerms].filter((x) => !own.has(x) && !GENERIC.has(x)).length;
      if (extra > 0) continue;
      if (!best || t.length > normalized(best.title.en).length) best = c;
    }
  }
  return best;
}

// "Which… and how…": two questions in one, each answered from its own place.
const SPLIT = / (?:and|и) (?=how |what |why |when |which |как |какво |защо |кога |кои |коя |какви )/u;
function parts(question: string): string[] {
  const n = normalized(question);
  const split = n.split(SPLIT).map((x) => x.trim()).filter(Boolean);
  return split.length === 2 && split.every((x) => termsOf(x).some((t) => !GENERIC.has(t.stem))) ? split : [];
}

// How many of a FAQ entry's keywords the question hits (a compound match
// counts as strong).
function faqStrength(entry: FaqEntry, question: string): number {
  const text = normalized(question);
  if (entry.whenAll?.every((group) => group.some((k) => text.includes(` ${k}`)))) return Infinity;
  return entry.keywords.filter((k) => text.includes(` ${k}`)).length;
}

// FAQ topics whose single keywords also occur in the practice content:
// login ("заключ" — the spinal-pelvic lock), contact ("support"), terms
// ("правила"), register ("потвър").
const COLLIDING = new Set(['login', 'contact', 'terms', 'register']);

// One passage holds every specific word of the question, at least two.
const wholePassage = (question: string) => {
  const top = searchReliable(question)[0];
  return Boolean(top && top.full && top.coverage >= 0.9 && top.chunk.kind !== 'page' && top.chunk.kind !== 'summary');
};

// Supporting the site (donations), not contacting the team.
// "Live" ("на живо") as the question's only content word, with no activity
// it could describe (class, session, event, meeting, stream).
const LIVE_STEMS = new Set(['live', 'живо']);
const LIVE_ACTIVITIES = ['class', 'session', 'event', 'meeting', 'stream', 'online', 'занимани', 'сеси', 'събити', 'срещ', 'клас', 'онлайн', 'излъчв'];
function isBareLive(question: string): boolean {
  const terms = termsOf(question).filter((t) => !GENERIC.has(t.stem) && !GENERIC.has(t.loose));
  return terms.length > 0 && terms.every((t) => LIVE_STEMS.has(t.stem)) && !hasAny(question, LIVE_ACTIVITIES);
}

const SUPPORT_US = ['support kuko', 'support the site', 'support you', 'support us', 'подкрепи ни', 'donat', 'подкрепя', 'подкрепи', 'подкрепим', 'дари', 'дарение', 'дарения'];

export function answerQuestion(question: string, ctx?: TedContext): TedAnswer {
  // "In English, please": the previous answer again, in that language.
  const requested = requestedLanguage(question);
  if (requested && ctx) {
    const again = answerQuestion(ctx.question);
    return { ...again, lang: requested, context: again.context ?? ctx };
  }

  const faq = (id: string) => FAQ.find((e) => e.id === id)!;
  let entry = matchFaq(question);
  if (entry && setsAsideProgramMatch(entry, question)) entry = null;
  if (entry && namesTheGuide(entry, question)) entry = null;
  if (entry && entry.id === 'programs' && namesOrganReset(question)) entry = null;

  const intent = detectIntent(question);
  const concepts = detectConcepts(question);
  const specificCount = termsOf(question).filter((t) => !GENERIC.has(t.stem) && !GENERIC.has(t.loose)).length;
  const entities = findEntities(question);
  const exact = entities.filter((e) => e.exact).map((e) => e.entity);
  const followed = !exact.length && ctx?.entity && isFollowUp(question, specificCount) ? entityById(ctx.entity) : undefined;

  const done = (doc: DocAnswer | null, e: FaqEntry | null = entry): TedAnswer => {
    if (!doc && !e) return { entry: null, doc: null };
    const entity = doc?.entity ?? followed?.id ?? (e ? undefined : ctx?.entity);
    const earlier = ctx && entity && ctx.entity === entity ? ctx.chunkIds : [];
    const chunkIds = [...new Set([...earlier, ...(doc?.chunkIds ?? [])])];
    return { entry: e, doc, context: { question, entity, chunkIds, doc } };
  };

  // "Live" with nothing to say what it's about: not the Liver practice, and
  // not a guess. "Where do you live?" asks about something the site doesn't
  // publish; "Is it live?" gets a short question back. With an activity
  // ("live online classes") or anything else to answer ("I live alone, can I
  // practise?"), the question goes on as usual.
  if (isBareLive(question)) return /\bwhere\b|къде/iu.test(question) ? { entry: null, doc: null } : done(clarifyAnswer(PHRASES.clarifyLive), null);

  // "Tell me more" continues the previous topic.
  if (intent === 'more' && ctx && !exact.length && specificCount <= 2) return done(continuation(ctx), null);

  // Money, programs and health claims keep their fixed answers.
  const guarded = (): TedAnswer | null => {
    if (hasAny(question, MONEY_TERMS)) return done(null, faq('pricing'));
    if (isProgramQuestion(question) && !namesOrganReset(question)) return done(null, entry ?? faq('programs'));
    if (isHealthClaim(question)) return done(null, faq('medical'));
    return null;
  };

  // A heading named word for word.
  const heading = namedHeading(question);
  if (heading && !(entry && ['pricing', 'programs', 'medical'].includes(entry.id))) {
    const g = guarded();
    if (g) return g;
    return done(passageAnswer(heading, [], { whole: true }), null);
  }

  // Where to begin, in words the FAQ doesn't list.
const BEGINNER_CUES = ['day one', 'day 1', 'first day', 'where do i begin', 'what do i do first', 'very first', 'първия ден', 'първи ден', 'от къде да почна', 'откъде да почна'];

// Asking what to expect ("What should I expect during my first practices?").
const EXPECT_WORDS = ['expect', 'what will i feel', 'what might i feel', 'what may i feel', 'очаквам', 'очаква', 'какво ще усетя', 'какво може да усетя'];

// Supporting KUKO WAY: the Support Us page, not the contact answer.
  if (hasAny(question, SUPPORT_US) && !hasAny(question, ['contact', 'свърж', 'email', 'имейл'])) {
    return done(pageAnswer(SITE_PAGES.find((p) => p.id === 'support-us')!), null);
  }

  // What to expect — in general, in the body, the thoughts or the emotions —
  // is the practitioner's guide, not the beginner's path ("first practices"
  // is about what you may feel, not where to start). Not for a named practice
  // or one being discussed, a symptom (the safety answers), a request for help
  // or steps ("My body feels stiff, what can help?"), or a health claim.
  const expecting = expectQuestion(question, specificCount);
  if (
    expecting &&
    intent === 'general' &&
    (!entry || OVERRIDABLE.has(entry.id)) &&
    !exact.length &&
    followed?.kind !== 'practice' &&
    !concepts.some((c) => SYMPTOMS.includes(c)) &&
    !isHealthClaim(question)
  ) {
    return done(expecting === 'general' ? expectAnswer() : aspectAnswer(expecting), null);
  }

  const beginnerWord = / beginner | начинаещи /u.test(applySynonyms(question));
  if ((!entry || OVERRIDABLE.has(entry.id)) && !exact.length && (hasAny(question, BEGINNER_CUES) || beginnerWord)) return done(beginnerAnswer(), null);

  // „Травма“ is an injury and an emotional trauma: a question about emotions
  // that the medical answer caught on that one word gets the guide.
  if (entry?.id === 'medical' && concepts.includes('emotions') && faqStrength(entry, question) === 1) entry = null;

  // Site topics with a fixed answer (account, prices, programs, policies, the
  // assistant itself) keep it.
  // …unless one keyword caught it and a passage covers the whole question
  // ("гръбначно-тазово заключване" is not a locked account).
  if (entry?.id === 'audience' && unknownTerms(question).length > 0) return { entry: null, doc: null };
  if (entry && !OVERRIDABLE.has(entry.id) && !(COLLIDING.has(entry.id) && faqStrength(entry, question) === 1 && wholePassage(question))) return done(null);
  if (entry && !OVERRIDABLE.has(entry.id)) entry = null;
  const g = guarded();
  if (g) return g;

  // A named (or followed-up) practice.
  const practices = exact.filter((e) => e.kind === 'practice');
  if (intent === 'compare' && exact.length >= 2) return done(compareAnswer(exact.slice(0, 3).map(compareItem)), null);
  if (practices.length >= 2 && intent !== 'howto') return done(compareAnswer(practices.slice(0, 3).map(compareItem)), null);
  const onlyPartial = entities.filter((e) => !e.exact && e.entity.kind === 'practice');
  const single = !exact.length && onlyPartial.length === 1 && onlyPartial[0].rare ? onlyPartial[0].entity : undefined;
  const practice = practices[0] ?? single ?? (followed?.kind === 'practice' ? followed : undefined);
  // A follow-up about the practice already discussed answers only the new
  // question, without its introduction again.
  if (practice) return done(practiceAnswer(practiceOf(practice), focusFor(intent, concepts), { followUp: practice === followed }), null);

  // Seated practice, symptoms and what to expect: the guide leads.
  if (concepts.includes('seated') && !concepts.some((c) => SYMPTOMS.includes(c))) return done(seatedAnswer(), null);
  if (concepts.some((c) => SYMPTOMS.includes(c))) return done(safetyFor(question, concepts), null);

  // A handbook chapter asked about as a whole ("Tell me about Foundations of
  // Fascia", „Какво да очаквам?“): its text, or what each section says.
  const asksWho = hasAny(question, ['who', 'кой', 'коя', 'кои са хората']);
  // What to expect (during the first practices, in general): the
  // practitioner's guide's own answer, not the beginner's path.
  if (hasAny(question, EXPECT_WORDS)) return done(chapterAnswer('what-to-expect'), null);

  const chapter = asksWho ? undefined : (exact.find((e) => e.kind === 'chapter') ?? (followed?.kind === 'chapter' ? followed : undefined));
  const chapterWords = chapter ? Math.max(...chapter.names.map((n) => n.size)) : 0;
  if (chapter && specificCount <= chapterWords) return done(chapterAnswer(chapter.id.slice('chapter:'.length)), null);

  // Where to start: the Start Here answer with the actual first steps.
  // The composed answer covers what the FAQ's route summary says, so it
  // replaces it rather than repeating it.
  if (entry?.id === 'start' && !exact.some((e) => e.kind === 'practice')) return done(beginnerAnswer(), null);

  // Two questions in one: each part from its own place.
  const split = parts(question);
  if (split.length === 2 && !exact.length) {
    const [a, b] = split.map((x) => searchReliable(x).find((h) => h.chunk.kind !== 'summary' && h.chunk.kind !== 'page' && h.chunk.kind !== 'practice-steps'));
    if (a && b && a.chunk.id !== b.chunk.id) return done(passageAnswer(a.chunk, [b.chunk], { whole: true }), null);
  }

  // The content search, ranked once. A passage that names the question's
  // exact title (or covers all of it) outranks a recommendation or a page
  // name inside the question ("Which practices form the tension reset?").
  // Short website summaries never stand in for the text they summarise.
  // People's names stay in Latin letters in the Bulgarian text (Garry
  // Lineham); practice names there are Cyrillic.
  const NAMES = /[A-Z][a-z]+ (?:van )?[A-Z][a-z]+/;
  const ranked = searchReliable(question);
  const byPeople = asksWho ? [...ranked.filter((h) => NAMES.test(h.chunk.text.bg)), ...ranked.filter((h) => !NAMES.test(h.chunk.text.bg))] : ranked;
  const hits = byPeople.filter((h, _, all) => h.chunk.kind !== 'summary' || all.every((x) => x.chunk.kind === 'summary'));
  const top = hits[0];
  const passageWins = Boolean(top && !top.chunk.entity.startsWith('practice:') && top.chunk.kind !== 'page' && (top.strong || (top.full && top.coverage >= 0.8)));

  // Lists and recommendations.
  const mentionsVideos = hasAny(question, ['video', 'youtube', 'видео', 'видеа', 'ютюб']);
  if (intent === 'list') return done(mentionsVideos ? videosAnswer() : practicesListAnswer(), entry);
  if (intent === 'recommend' && !passageWins) {
    const rec = recommendFor(question);
    if (rec) return done(rec, null);
  }

  // A named site page (Feel Better Now, Library, Courses…). A FAQ answer
  // about the section itself (Learn, Practices, Videos) keeps its place.
  const page = exact.find((e) => e.kind === 'page') ?? (followed?.kind === 'page' ? followed : undefined);
  if (page && (!entry || entry.id === 'navigation') && !passageWins && !(top?.strong && top.chunk.kind !== 'page')) {
    return done(pageAnswer(SITE_PAGES.find((p) => `page:${p.id}` === page.id)!), null);
  }

  // The content itself: the best passage (its whole section), with
  // supporting ones. A general FAQ answer gives way when the passage covers
  // every specific word of the question.
  // The generic Practices/Navigation answer, caught by the one word "practice"
  // or "where", gives way to any reliable passage ("what should I drink after
  // practice" is about drinking).
  const genericOnly = entry !== null && ['practices', 'navigation'].includes(entry.id) && faqStrength(entry, question) === 1;
  const covers = top && (top.strong || top.full || (top.allSpecific && top.coverage >= 0.85) || genericOnly);
  if (top && (entry === null || covers) && !(entry && (top.chunk.kind === 'page' || top.chunk.kind === 'summary'))) {
    // A Start Here summary points to its chapter: the chapter answers.
    if (top.chunk.kind === 'summary') return done(chapterAnswer(top.chunk.entity.slice('chapter:'.length)), null);
    const owner = top.chunk.entity.startsWith('practice:') ? entityById(top.chunk.entity) : undefined;
    if (owner && top.chunk.kind !== 'practice-safety') return done(practiceAnswer(practiceOf(owner), focusFor(intent, concepts)), null);
    return done(passageAnswer(top.chunk, supportingFor(hits, top, question), { whole: true, question }), null);
  }

  // A name given only in part: offer the candidates rather than guess.
  const partial = entities.filter((e) => !e.exact && e.entity.kind !== 'chapter').slice(0, 4);
  const genericEntry = !entry || ['practices', 'navigation'].includes(entry.id);
  if (partial.length && genericEntry) {
    return done(suggestionAnswer(partial.map((p) => ({ title: p.entity.title, href: p.entity.href, entity: p.entity.id }))), null);
  }

  // A question about something the site never mentions ("calories", "a
  // studio in Sofia") gets the honest "not found", not a general answer.
  if (entry && ['practices', 'navigation'].includes(entry.id)) {
    const specific = FAQ.filter((e) => !OVERRIDABLE.has(e.id) && faqStrength(e, question) >= faqStrength(entry!, question) && faqStrength(e, question) > 0)[0];
    if (specific) return done(null, specific);
    if (unknownTerms(question).length > 0) return { entry: null, doc: null };
  }

  // The FAQ answer, with the substance behind it where there is some.
  if (entry?.id === 'start') return done(beginnerAnswer(), null);
  if (entry?.id === 'videos') return done(videosAnswer());
  if (entry?.id === 'practices' && hasAny(question, WHAT_QUESTION.map((w) => w.trim()))) return done(practicesListAnswer());
  if (entry) return done(null);
  return { entry: null, doc: null };
}
