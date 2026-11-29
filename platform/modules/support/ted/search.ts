// Ted's search over the knowledge base: deterministic keyword ranking (BM25
// with a title boost), precise and loose stems, and a reliability check that
// measures how much of the question a chunk actually covers. Plus entity
// detection: which practice, page or chapter a question names, even partly
// or in the other language.
import { handbookSectionHref } from '@/modules/kuko-way/handbook';
import { getAllPractices, getHandbookSections } from '@/modules/kuko-way/service';
import { CHUNKS, SITE_PAGES, both, practiceHref, type Chunk } from './knowledge';
import { STOPWORDS, applySynonyms, termsOf, type Term, type Text } from './text';

// ---------------------------------------------------------------------------
// Index

type Bag = Map<string, number>;

type Indexed = {
  chunk: Chunk;
  title: Bag;
  text: Bag;
  titleLoose: Set<string>;
  textLoose: Set<string>;
  titleByLocale: Set<string>[];
  length: number;
  // Normalized title and text, for phrase matches.
  phrase: string;
};

function bag(terms: Term[], key: 'stem' | 'loose' = 'stem'): Bag {
  const out: Bag = new Map();
  for (const t of terms) out.set(t[key], (out.get(t[key]) ?? 0) + 1);
  return out;
}

const INDEX: Indexed[] = CHUNKS.map((chunk) => {
  const titleTerms = [...termsOf(chunk.title.bg), ...termsOf(chunk.title.en)];
  const textTerms = [...termsOf(chunk.text.bg), ...termsOf(chunk.text.en)];
  return {
    chunk,
    title: bag(titleTerms),
    text: bag(textTerms),
    titleLoose: new Set(titleTerms.map((t) => t.loose)),
    textLoose: new Set(textTerms.map((t) => t.loose)),
    // Exact-title matching uses the loose stems ("фасция"/"фасцията").
    titleByLocale: [new Set(termsOf(chunk.title.bg).map((t) => t.loose)), new Set(termsOf(chunk.title.en).map((t) => t.loose))],
    length: textTerms.length + titleTerms.length,
    phrase: applySynonyms(`${chunk.title.bg} . ${chunk.text.bg} . ${chunk.title.en} . ${chunk.text.en}`),
  };
});

const N = INDEX.length;
const AVG = INDEX.reduce((n, d) => n + d.length, 0) / N;

// Long prefixes (eight letters) of every word, to tell "instructor" from
// "instructions" when a question is a single word.
const DF8 = new Map<string, number>();
const DF = new Map<string, number>();
// In how many distinct practices, chapters, pages or guide sections a stem occurs.
const ENTITY_DF = new Map<string, Set<string>>();
const DF_LOOSE = new Map<string, number>();
for (const doc of INDEX) {
  for (const s of new Set([...doc.title.keys(), ...doc.text.keys()])) {
    DF.set(s, (DF.get(s) ?? 0) + 1);
    (ENTITY_DF.get(s) ?? ENTITY_DF.set(s, new Set()).get(s)!).add(doc.chunk.entity);
  }
  for (const w of new Set([...termsOf(doc.chunk.title.bg), ...termsOf(doc.chunk.title.en), ...termsOf(doc.chunk.text.bg), ...termsOf(doc.chunk.text.en)].map((t) => t.word.slice(0, 8)))) DF8.set(w, (DF8.get(w) ?? 0) + 1);
  for (const s of new Set([...doc.titleLoose, ...doc.textLoose])) DF_LOOSE.set(s, (DF_LOOSE.get(s) ?? 0) + 1);
}

// A whole English word of four letters is its own stem, and also the loose
// stem (first four letters) of longer, unrelated words: "live" is not "liver",
// "pull" is not "pullover". It matches itself and its own forms — an ending
// that starts with s, e, i or m (-s, -es, -ed, -er, -ing, -ment: "move"/
// "movement", "long"/"longer") — never another word that happens to start
// with it. Bulgarian words keep the loose match for their endings.
const wholeEnglish = (t: Term) => t.word.length === 4 && /^[a-z]+$/.test(t.word);
const ENDINGS = ['', 's', 'e', 'i', 'm'];
const forms = (t: Term) => ENDINGS.map((e) => `${t.word}${e}`);
const hasWhole = (t: Term, stems: { has: (s: string) => boolean }) => forms(t).some((f) => stems.has(f));
const knownLoose = (t: Term) => (wholeEnglish(t) ? hasWhole(t, DF) : DF_LOOSE.has(t.loose));

// Rarer terms weigh more. A term the content never uses gets the highest
// weight, so a question about something unpublished ("mobile app") is not
// "covered" by its common words.
const idf = (df: number) => Math.log(1 + (N - df + 0.5) / (df + 0.5));
const termWeight = (t: Term) => {
  const df = DF.get(t.stem) ?? (wholeEnglish(t) ? forms(t).map((f) => DF.get(f)).find((n) => n !== undefined) : DF_LOOSE.get(t.loose));
  return idf(df ?? 0);
};

// "Practice" and its translations are in nearly every chunk and name a FAQ
// topic of their own: they never make a match on their own.
export const GENERIC = new Set(['pract', 'prac', 'практ', 'прак']);
const isGeneric = (t: Term) => GENERIC.has(t.stem) || GENERIC.has(t.loose);

// ---------------------------------------------------------------------------
// Ranking

export type Hit = {
  chunk: Chunk;
  score: number;
  // The question names this chunk's title exactly.
  strong: boolean;
  // Every specific (non-generic) question term, at least two, is in the chunk.
  full: boolean;
  // Share of the question's weight the chunk covers (0–1).
  coverage: number;
  matched: number;
  // Every specific question term (at least one) is in the chunk.
  allSpecific: boolean;
};

const K1 = 1.2;
const B = 0.6;

// A title match is "strong" when the question asks about exactly that title:
// every specific question term is in the title (in one language), and the
// title has at most one term more. A one-word question needs a one-word title.
function isStrong(query: Set<string>, title: Set<string>): boolean {
  if (query.size === 0 || title.size === 0) return false;
  for (const t of query) if (!title.has(t)) return false;
  return query.size === 1 ? title.size === 1 : title.size - query.size <= 1;
}

export type SearchOptions = {
  // Only chunks for which this returns true.
  filter?: (chunk: Chunk) => boolean;
  // Extra multiplier per chunk (e.g. authority for safety questions).
  boost?: (chunk: Chunk) => number;
};

export function rank(question: string, options: SearchOptions = {}): Hit[] {
  const query = dedupe(termsOf(question));
  const specific = query.filter((t) => !isGeneric(t));
  if (query.length === 0) return [];
  const totalWeight = query.reduce((n, t) => n + (isGeneric(t) ? 0.2 : termWeight(t)), 0);
  const specificStems = new Set(specific.map((t) => t.loose));
  // Pairs of consecutive question words with at least one real word in them
  // ("след всяка маневра"): a chunk with the same pair reads the same way.
  const words = applySynonyms(question).trim().split(' ');
  const pairs = words.slice(1).map((w, i) => ` ${words[i]} ${w}`).filter((pair) => pair.trim().split(' ').some((w) => w.length >= 3 && !STOPWORDS.has(w)));
  const hits: Hit[] = [];
  for (const doc of INDEX) {
    if (options.filter && !options.filter(doc.chunk)) continue;
    let score = 0;
    let covered = 0;
    let matched = 0;
    let matchedSpecific = 0;
    for (const t of query) {
      const w = isGeneric(t) ? 0.2 : termWeight(t);
      let tf = (doc.title.get(t.stem) ?? 0) * 3 + (doc.text.get(t.stem) ?? 0);
      let factor = 1;
      if (tf === 0) {
        // Loose stem: same first four letters ("рамото"/"раменете").
        const loose = wholeEnglish(t)
          ? (hasWhole(t, doc.title) ? 3 : 0) + (hasWhole(t, doc.text) ? 1 : 0)
          : (doc.titleLoose.has(t.loose) ? 3 : 0) + (doc.textLoose.has(t.loose) ? 1 : 0);
        if (loose === 0) continue;
        tf = loose;
        // A word of four letters or fewer is its own loose stem: a full match.
        factor = t.word.length <= 4 ? 1 : 0.6;
      }
      matched += 1;
      if (!isGeneric(t)) matchedSpecific += 1;
      covered += w * factor;
      score += w * factor * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / AVG)));
    }
    if (matched === 0) continue;
    const strong = doc.titleByLocale.some((title) => isStrong(specificStems, title));
    const full = specific.length >= 2 && matchedSpecific === specific.length;
    const coverage = totalWeight > 0 ? covered / totalWeight : 0;
    const closest = Math.min(...doc.titleByLocale.map((title) => title.size));
    score += 0.8 * pairs.filter((pair) => doc.phrase.includes(pair)).length;
    score *= doc.chunk.weight * (options.boost?.(doc.chunk) ?? 1);
    if (strong) score += 100 - closest;
    hits.push({ chunk: doc.chunk, score, strong, full, coverage, matched, allSpecific: specific.length >= 1 && matchedSpecific === specific.length });
  }
  return hits.sort((a, b) => b.score - a.score || b.chunk.authority - a.chunk.authority);
}

function dedupe(terms: Term[]): Term[] {
  const seen = new Set<string>();
  return terms.filter((t) => (seen.has(t.stem) ? false : (seen.add(t.stem), true)));
}

// Reliable: a strong title match, or at least two question terms in one
// chunk carrying most of the question's weight. Anything weaker is not an
// answer — Ted says it couldn't find it rather than guess.
export function isReliable(hit: Hit, query: string): boolean {
  if (hit.strong) return true;
  const query_ = dedupe(termsOf(query));
  const n = query_.length;
  // One rare word the content uses in only a few places ("pregnant") is
  // specific enough; one common word is not.
  if (n === 1) {
    const df8 = DF8.get(query_[0].word.slice(0, 8)) ?? 0;
    return hit.matched === 1 && df8 >= 1 && df8 <= 3 && !isGeneric(query_[0]);
  }
  return hit.matched >= 2 && hit.coverage >= 0.62;
}

export function searchReliable(question: string, options: SearchOptions = {}): Hit[] {
  return rank(question, options).filter((h) => isReliable(h, question));
}

// The question's specific words that the published content never uses
// ("calories", "studio", "Sofia"): a sign the answer isn't on the site.
export function unknownTerms(question: string): string[] {
  return dedupe(termsOf(question))
    .filter((t) => !isGeneric(t) && !DF.has(t.stem) && !knownLoose(t))
    .map((t) => t.word);
}

// ---------------------------------------------------------------------------
// Entities

export type EntityKind = 'practice' | 'page' | 'chapter';

export type Entity = {
  id: string;
  kind: EntityKind;
  title: Text;
  href: string;
  // Stem sets of each name (title in both languages, aliases).
  names: Set<string>[];
};

const stems = (text: string) => new Set(termsOf(text, { synonyms: false }).map((t) => t.stem));

export const ENTITIES: Entity[] = [
  ...getAllPractices().map((p) => ({
    id: `practice:${p.id}`,
    kind: 'practice' as const,
    title: both(p.title),
    href: practiceHref(p),
    names: [stems(both(p.title).bg), stems(both(p.title).en)].filter((s) => s.size > 0),
  })),
  ...getHandbookSections().map((section) => ({
    id: `chapter:${section.id}`,
    kind: 'chapter' as const,
    title: both(section.title),
    href: handbookSectionHref(section),
    names: [stems(both(section.title).bg), stems(both(section.title).en)].filter((s) => s.size > 0),
  })),
  ...SITE_PAGES.map((page) => ({
    id: `page:${page.id}`,
    kind: 'page' as const,
    title: page.title,
    href: page.href,
    names: page.names.flatMap((n) => [stems(n.bg), stems(n.en)]).filter((s) => s.size > 0),
  })),
];

export const entityById = (id: string) => ENTITIES.find((e) => e.id === id);

// How many entity names each stem appears in: a stem in only one is
// distinctive ("palate", „небцето“), one in several is not ("twist").
const NAME_DF = new Map<string, number>();
for (const e of ENTITIES) for (const s of new Set(e.names.flatMap((n) => [...n]))) NAME_DF.set(s, (NAME_DF.get(s) ?? 0) + 1);

// Words that never identify an entity on their own: a bare "reset" is
// neither Organ Reset nor a Reset Program (see the FAQ).
const NOT_DISTINCTIVE = new Set(['reset', 'ресет', 'рестa', 'реста', 'practi', 'pract', 'практ', 'free', 'безпл', 'body', 'тялот', 'тяло', 'scan', 'сканир', 'скани',
  // "live" / "на живо" alone don't name Member Meetings ("Where do you live?").
  'live', 'живо']);

// rare: the partial match rests on a word used in at most two places in the
// content ("thyroid"), so the entity can be answered directly.
export type EntityMatch = { entity: Entity; exact: boolean; score: number; rare: boolean };

// Entities the question names: `exact` when every word of one of its names
// is in the question; otherwise a partial match on a distinctive word
// (a suggestion, never an answer on its own).
export function findEntities(question: string): EntityMatch[] {
  const words_ = termsOf(question, { synonyms: false }).map((t) => t.stem);
  const numbers: string[] = question.match(/\d+/g) ?? [];
  // A name word is in the question when a question word starts with it, or
  // it starts with a question word of four letters or more ("ear"/"ears").
  // A short name word (three letters) only as itself or its plural ("ear"/
  // "ears"), not as the start of another word ("път"/"пъти").
  // A whole English word shorter than a stem is not the start of a longer
  // name word: "live" is not "liver" (Bulgarian words keep their endings
  // matched — "врат"/"врата").
  const prefixOf = (q: string, w: string) => w.startsWith(q) && q.length >= 4 && (q.length >= 5 || !/^[a-z]+$/.test(q) || w === `${q}s` || w === `${q}es`);
  const inQuestion = (w: string) =>
    numbers.includes(w) ||
    words_.some((q) => q === w || (q.startsWith(w) && (w.length >= 4 || q === `${w}s`)) || prefixOf(q, w));
  const qWithNumbers = { has: inQuestion };
  const out: EntityMatch[] = [];
  for (const entity of ENTITIES) {
    let best: EntityMatch | null = null;
    for (const name of entity.names) {
      const words = [...name].filter((w) => !GENERIC.has(w) && !GENERIC.has(w.slice(0, 4)));
      if (words.length === 0) continue;
      const hit = words.filter((w) => qWithNumbers.has(w)).length;
      if (hit === 0) continue;
      // "Body Scan #1": the number must match too, if the question has one.
      const number = (localTitleNumber(entity) ?? '').trim();
      const numberOk = !number || !/\d/.test(question) || qWithNumbers.has(number);
      if (!numberOk) continue;
      const exact = hit === words.length;
      // Distinctive: a word in at most three names ("ear": Ear Pull, Ear Twist).
      // …and rare in the content too ("thyroid", not "release").
      const distinctive = words.some((w) => qWithNumbers.has(w) && (NAME_DF.get(w) ?? 0) <= 3 && !NOT_DISTINCTIVE.has(w) && (ENTITY_DF.get(w)?.size ?? 0) <= 4);
      const rare = words.some((w) => qWithNumbers.has(w) && (NAME_DF.get(w) ?? 0) === 1 && (ENTITY_DF.get(w)?.size ?? 0) <= 2);
      if (!exact && !distinctive) continue;
      const score = hit / words.length + (exact ? 1 : 0) + hit * 0.01;
      if (!best || score > best.score) best = { entity, exact, score, rare };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.score - a.score);
}

function localTitleNumber(entity: Entity): string | null {
  return entity.title.en.match(/#(\d+)/)?.[1] ?? null;
}
