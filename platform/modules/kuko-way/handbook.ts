// Where each chapter of the beginner's handbook (content/start-here.ts —
// transcribed verbatim, except the safety sentences on dizziness, pain and
// nausea aligned with the practitioner's guide; never edited here) lives and
// where it is listed. Two separate questions:
//
//   • Its URL (START_HERE_SECTION_IDS / LEARN_SECTION_IDS): every chapter has
//     exactly one page, under /practices/start-here or /learn. These URLs are
//     permanent; the other prefix redirects to it.
//   • Its listing:
//       – Start Here (/practices/start-here) is the guided beginner path
//         through its six chapters.
//       – Learn (/learn) lists everything that explains KUKO WAY
//         (LEARN_CHAPTER_IDS), whichever URL a chapter has.
//       – The Library lists the practical guides (LIBRARY_GUIDE_IDS).
//     Learn and the Library never list the same chapter, and together they
//     list all of them.
//
// Kept free of content imports so client components (the Library) can use it
// too.

export const START_HERE_SECTION_IDS = [
  'intro',
  'what-is-kuko-way',
  'our-beliefs',
  // "Foundations of Fascia" is practical technique — intention, fixing and
  // locking, counter-rotation, moving slowly, breathing — needed before the
  // first practice, so it belongs to the getting-started path.
  'fascia-fundamentals',
  'getting-started-tips',
  'what-to-expect',
] as const;

export const LEARN_SECTION_IDS = [
  'evolution-of-training',
  'what-is-fascia',
  'what-is-fascial-maneuver',
  'body-zones',
  'body-fundamentals',
] as const;

// Start Here groups its chapters into two short phases before the first
// practice (labels: startHere.phaseOrient / startHere.phasePrepare).
export const START_HERE_PHASES: { labelKey: 'startHere.phaseOrient' | 'startHere.phasePrepare'; sectionIds: string[] }[] = [
  { labelKey: 'startHere.phaseOrient', sectionIds: ['intro', 'what-is-kuko-way', 'our-beliefs'] },
  { labelKey: 'startHere.phasePrepare', sectionIds: ['fascia-fundamentals', 'getting-started-tips', 'what-to-expect'] },
];

// The "What to Expect" step also carries the practitioner's guide
// (content/practitioner-guide.ts) above the chapter. Links to the guide use
// this page and a section id as the anchor (#discomfort, …); the chapter
// itself follows under #handbook.
export const WHAT_TO_EXPECT_ID = 'what-to-expect';
export const WHAT_TO_EXPECT_HREF = '/practices/start-here/kakvo-da-ochakvate';
export const GUIDE_HANDBOOK_ANCHOR = 'handbook';

export function isLearnSection(id: string): boolean {
  return (LEARN_SECTION_IDS as readonly string[]).includes(id);
}

// The chapters Learn lists, in reading order.
export const LEARN_CHAPTER_IDS = [
  'intro',
  'what-is-kuko-way',
  'our-beliefs',
  'fascia-fundamentals',
  'what-to-expect',
  ...LEARN_SECTION_IDS,
] as const;

// The practical guides the Library lists.
export const LIBRARY_GUIDE_IDS = ['getting-started-tips'] as const;

export function isLibraryGuide(id: string): boolean {
  return (LIBRARY_GUIDE_IDS as readonly string[]).includes(id);
}

// The one canonical URL for a handbook chapter.
export function handbookSectionHref(section: { id: string; slug: string }): string {
  return isLearnSection(section.id) ? `/learn/${section.slug}` : `/practices/start-here/${section.slug}`;
}

// A chapter page under /practices/start-here is a Start Here step unless the
// link that opened it says otherwise (?from=…): Learn's chapters then read as
// part of Learn, and the Library's guide as a guide of its own. Same page and
// content; only the label and the links around it change.
export type ChapterContext = 'learn' | 'library';

// Anything unknown, or a context that doesn't list this chapter, is ignored.
export function chapterContext(id: string, from: string | string[] | undefined): ChapterContext | undefined {
  if (from === 'learn' && (LEARN_CHAPTER_IDS as readonly string[]).includes(id)) return 'learn';
  if (from === 'library' && isLibraryGuide(id)) return 'library';
  return undefined;
}

// Links to a chapter from Learn and from the Library. The /learn pages always
// belong to Learn, so they need no context.
export function learnChapterHref(section: { id: string; slug: string }): string {
  const href = handbookSectionHref(section);
  return isLearnSection(section.id) ? href : `${href}?from=learn`;
}

export function libraryGuideHref(section: { id: string; slug: string }): string {
  return `${handbookSectionHref(section)}?from=library`;
}
