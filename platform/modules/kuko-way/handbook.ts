// Which page owns each chapter of the beginner's handbook
// (content/start-here.ts — transcribed verbatim, except the safety sentences
// on dizziness, pain and nausea aligned with the practitioner's guide; never
// edited here). Every
// chapter has exactly one home, so nothing is listed twice:
//
//   • Start Here (/practices/start-here) — orientation and first steps: what
//     KUKO WAY is, how to practise, what to expect, then the first practice.
//   • Learn (/learn) — understanding and reference: the body and fascia
//     behind the practice, for reading at any point.
//
// The order of each list is the reading order on that page. Kept free of
// content imports so client components (the Library) can use it too.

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

// The one canonical URL for a handbook chapter.
export function handbookSectionHref(section: { id: string; slug: string }): string {
  return isLearnSection(section.id) ? `/learn/${section.slug}` : `/practices/start-here/${section.slug}`;
}
