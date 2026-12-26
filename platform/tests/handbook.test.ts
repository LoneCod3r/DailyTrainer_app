import { describe, it, expect } from 'vitest';
import { getHandbookSections, getLearnChapters, getLearnSections, getStartHereSections } from '@/modules/kuko-way/service';
import {
  chapterContext,
  handbookSectionHref,
  isLibraryGuide,
  LEARN_SECTION_IDS,
  learnChapterHref,
  LIBRARY_GUIDE_IDS,
  libraryGuideHref,
  START_HERE_PHASES,
  START_HERE_SECTION_IDS,
} from '@/modules/kuko-way/handbook';

// Every handbook chapter has exactly one page (URL), and is listed by either
// Learn or the Library — never both, and none may be dropped.
describe('handbook chapter ownership', () => {
  const all = getHandbookSections().map((s) => s.id);

  it('gives every handbook chapter exactly one home', () => {
    const owned = [...START_HERE_SECTION_IDS, ...LEARN_SECTION_IDS];
    expect(new Set(owned).size).toBe(owned.length); // no chapter in both
    expect([...owned].sort()).toEqual([...all].sort()); // none missing, none unknown
  });

  it('the /practices/start-here and /learn pages are disjoint', () => {
    const startHere = new Set(getStartHereSections().map((s) => s.id));
    const learn = getLearnSections().map((s) => s.id);
    expect(learn.filter((id) => startHere.has(id))).toEqual([]);
    expect(startHere.size + learn.length).toBe(all.length);
  });

  it('Start Here phases cover exactly its own chapters, once each', () => {
    const phased = START_HERE_PHASES.flatMap((p) => p.sectionIds);
    expect(phased).toEqual([...START_HERE_SECTION_IDS]);
  });

  it('gives every Start Here chapter a website-only summary in both languages, never handbook text', () => {
    const handbookText = getHandbookSections().flatMap((s) => [
      ...(s.paragraphs ?? []),
      ...(s.subsections ?? []).flatMap((sub) => sub.paragraphs),
    ]);
    for (const s of getStartHereSections()) {
      expect(s.summary?.bg).toBeTruthy();
      expect(s.summary?.en).toBeTruthy();
      expect(handbookText.some((p) => p.bg === s.summary!.bg || p.en === s.summary!.en)).toBe(false);
    }
    // Summaries belong to the Start Here listing only — never to the
    // handbook chapters themselves or to Learn.
    expect(getHandbookSections().some((s) => s.summary)).toBe(false);
    expect(getLearnSections().some((s) => s.summary)).toBe(false);
  });

  it('Learn lists the ten KUKO WAY chapters in the approved order', () => {
    expect(getLearnChapters().map((s) => s.title.en)).toEqual([
      'Introduction',
      'What Is KUKO WAY?',
      'Our Beliefs',
      'Foundations of Fascia',
      'What to Expect',
      'Development of Fascial Maneuver Training',
      'What Is Fascia?',
      'What Is a Fascial Maneuver?',
      'Body Zones',
      'Foundations of the Body',
    ]);
    // The very same chapters, not copies.
    for (const s of getLearnChapters()) expect(getHandbookSections().find((h) => h.id === s.id)).toBe(s);
  });

  it('Learn and the Library guides never list the same chapter, and together list all of them', () => {
    const learn = getLearnChapters().map((s) => s.id);
    const guides = all.filter(isLibraryGuide);
    expect(guides).toEqual([...LIBRARY_GUIDE_IDS]);
    expect(guides).toEqual(['getting-started-tips']);
    expect([...learn, ...guides].sort()).toEqual([...all].sort());
  });

  it('links each chapter to its owning page only', () => {
    for (const s of getStartHereSections()) expect(handbookSectionHref(s)).toBe(`/practices/start-here/${s.slug}`);
    for (const s of getLearnSections()) expect(handbookSectionHref(s)).toBe(`/learn/${s.slug}`);
  });

  it('Learn and Library links open the same page, adding only their context', () => {
    for (const s of getLearnChapters()) {
      const own = handbookSectionHref(s);
      expect(learnChapterHref(s)).toBe(own.startsWith('/learn/') ? own : `${own}?from=learn`);
    }
    const guide = getHandbookSections().find((s) => isLibraryGuide(s.id))!;
    expect(libraryGuideHref(guide)).toBe('/practices/start-here/saveti-za-nachalo?from=library');
  });

  it('accepts a context only for the chapters that place lists', () => {
    for (const s of getLearnChapters()) {
      expect(chapterContext(s.id, 'learn')).toBe('learn');
      expect(chapterContext(s.id, 'library')).toBeUndefined();
    }
    expect(chapterContext('getting-started-tips', 'library')).toBe('library');
    expect(chapterContext('getting-started-tips', 'learn')).toBeUndefined();
    for (const from of [undefined, '', 'Learn', 'other', '<script>', ['learn'], ['learn', 'library']]) {
      expect(chapterContext('intro', from)).toBeUndefined();
      expect(chapterContext('getting-started-tips', from)).toBeUndefined();
    }
  });
});
