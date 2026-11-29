// Groundedness: every sentence of a composed answer is published content,
// word for word, except Ted's own connecting phrases (PHRASES) and the
// interface labels it reuses (LABELS). Quotes are the approved text exactly
// as published — nothing paraphrased, re-voiced or invented.
import { getAllPractices, getHandbookSections, getPractitionerGuide } from '@/modules/kuko-way/service';
import { localize } from '@/modules/kuko-way/types';
import { CHUNKS, LABELS, SITE_PAGES, VIDEO_TITLES } from '@/modules/support/ted/knowledge';
import { PHRASES, type DocAnswer } from '@/modules/support/ted/compose';
import { sentences } from '@/modules/support/ted/text';
import { startHereSummaries } from '@/modules/kuko-way/content/start-here-summaries';
import { SOURCES } from '@/modules/support/ted/compose';
import type { Lang } from './cases';

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

function corpus(lang: Lang): string {
  const parts: string[] = [];
  for (const c of CHUNKS) parts.push(c.title[lang], c.text[lang]);
  for (const p of getAllPractices()) {
    parts.push(localize(p.title, lang).value);
    for (const g of p.instructions ?? []) {
      if (g.label) parts.push(localize(g.label, lang).value);
      for (const s of g.steps) parts.push(localize(s, lang).value);
    }
  }
  for (const v of VIDEO_TITLES) parts.push(v[lang]);
  for (const page of SITE_PAGES) parts.push(page.title[lang]);
  for (const s of getHandbookSections()) parts.push(localize(s.title, lang).value);
  for (const s of getPractitionerGuide()) parts.push(localize(s.title, lang).value);
  for (const l of Object.values(LABELS)) parts.push(l[lang]);
  for (const s of Object.values(startHereSummaries)) parts.push(localize(s, lang).value);
  return norm(parts.join('\n'));
}

const CORPUS: Record<Lang, string> = { bg: corpus('bg'), en: corpus('en') };

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Ted's own phrases, as they can appear (templates filled with any title or
// number).
const T = { bg: '\u0001', en: '\u0001' };
const OWN: Record<Lang, RegExp[]> = { bg: [], en: [] };
for (const lang of ['bg', 'en'] as const) {
  const fixed = Object.values(PHRASES).filter((v) => typeof v !== 'function') as { bg: string; en: string }[];
  const templates = [
    PHRASES.steps(),
    PHRASES.steps(T),
    PHRASES.firstSteps(),
    PHRASES.firstSteps(T),
    PHRASES.moreSteps(0),
    PHRASES.organIncludes(T, 0, T),
    PHRASES.practicesSummary(0, T),
    PHRASES.videosSummary(0, T),
    PHRASES.chapterTopics(T),
    PHRASES.moreItems(0, T),
    PHRASES.beginnerLead(T),
    PHRASES.beginnerNow(0),
    PHRASES.beginnerThen(T),
    PHRASES.beginnerLater(T),
    SOURCES.practice(T),
    { bg: `${LABELS.important.bg} – „\u0001“`, en: `${LABELS.important.en} – “\u0001”` },
  ];
  for (const t of [...fixed, ...templates]) {
    const pattern = escape(norm(t[lang])).replace(/\u0001/g, '.+?').replace(/0/g, '\\d+');
    OWN[lang].push(new RegExp(`^${pattern}$`));
    // Long phrases are checked sentence by sentence too.
    for (const s of sentences(norm(t[lang]))) OWN[lang].push(new RegExp(`^${escape(s).replace(/\u0001/g, '.+?').replace(/0/g, '\\d+')}$`));
  }
}

const own = (t: string, lang: Lang) => OWN[lang].some((re) => re.test(t));
export const isOwnPhrase = (t: string, lang: Lang) => own(norm(t), lang);

const inCorpus = (t: string, lang: Lang) => {
  if (t.length < 4 || CORPUS[lang].includes(t) || own(t, lang)) return true;
  // A title or step in quotes.
  const unquoted = t.replace(/^[„“"]|[“”"]$/g, '');
  if (CORPUS[lang].includes(unquoted)) return true;
  // Two content paragraphs read as one ("Ask yourself: Do I feel…?").
  const halves = t.split(/(?<=:) /);
  return halves.length > 1 && halves.every((h) => CORPUS[lang].includes(norm(h)));
};

function groundedPiece(piece: string, lang: Lang): string[] {
  const text = norm(piece);
  if (!text || own(text, lang)) return [];
  // A practice with its parts: "Organ Reset (Ileocecal Valve, Stomach, …)".
  const withParts = text.match(/^(.+) \((.+)\)$/);
  if (withParts) return [withParts[1], ...withParts[2].split(', ')].map(norm).filter((t) => !inCorpus(t, lang));
  const missing: string[] = [];
  // List items read "Title – sentence"; compare pieces.
  for (const part of text.split(/ – (?=[A-ZА-Я„“"])/)) {
    for (const s of sentences(part)) {
      const t = norm(s);
      if (!inCorpus(t, lang)) missing.push(t);
    }
  }
  return missing;
}

export function ungrounded(doc: DocAnswer, lang: Lang): string[] {
  const out: string[] = [];
  if (doc.heading) out.push(...groundedPiece(doc.heading[lang], lang));
  out.push(...groundedPiece(doc.text[lang], lang));
  for (const b of doc.blocks) {
    if (b.title) out.push(...groundedPiece(b.title[lang], lang));
    if (b.kind === 'list') for (const i of b.items) out.push(...groundedPiece(i[lang], lang));
    else out.push(...groundedPiece(b.text[lang], lang));
  }
  return out;
}
