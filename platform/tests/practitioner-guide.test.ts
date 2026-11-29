import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { practitionerGuide } from '@/modules/kuko-way/content/practitioner-guide';
import { startHereSections } from '@/modules/kuko-way/content/start-here';
import {
  GUIDE_HANDBOOK_ANCHOR,
  handbookSectionHref,
  START_HERE_SECTION_IDS,
  WHAT_TO_EXPECT_HREF,
  WHAT_TO_EXPECT_ID,
} from '@/modules/kuko-way/handbook';
import type { LocalizedText } from '@/modules/kuko-way/types';

// The practitioner's guide "What to Expect on Your Journey Back to Yourself"
// (content/practitioner-guide.ts): the client's 5-page document, Bulgarian
// word for word, English from the reference translation in Expectations/.

const CYRILLIC = /[А-Яа-я]/;

function allTexts(): LocalizedText[] {
  return practitionerGuide.flatMap((s) => [
    s.eyebrow,
    s.navLabel,
    s.title,
    ...(s.paragraphs ?? []),
    ...(s.topics ?? []).flatMap((t) => [t.title, t.text]),
    ...(s.cards ?? []).flatMap((c) => [c.title, c.text]),
    ...(s.highlight ? [s.highlight] : []),
    ...(s.warning ? [s.warning.title, s.warning.text] : []),
  ]);
}

describe('practitioner guide content', () => {
  it('follows the document page by page: introduction, physical, mental, emotional, care', () => {
    expect(practitionerGuide.map((s) => s.id)).toEqual(['introduction', 'physical', 'mental', 'emotional', 'discomfort']);
    const [intro, physical, mental, emotional, care] = practitionerGuide;
    expect(intro.paragraphs).toHaveLength(4);
    for (const level of [physical, mental, emotional]) expect(level.topics).toHaveLength(4);
    expect(care.cards).toHaveLength(8);
    for (const section of [intro, physical, mental, emotional]) expect(section.highlight).toBeDefined();
    expect(care.highlight).toBeUndefined();
    expect(care.warning).toBeDefined();
    expect(practitionerGuide.filter((s) => s.warning)).toHaveLength(1);
  });

  it('has every text in both languages, each in its own language', () => {
    for (const text of allTexts()) {
      expect(text.bg.trim(), JSON.stringify(text)).not.toBe('');
      expect(text.en?.trim(), text.bg).toBeTruthy();
      expect(text.bg, text.bg).toMatch(CYRILLIC);
      expect(text.en!, text.en).not.toMatch(CYRILLIC);
    }
  });

  it('keeps the document’s headings and safety wording word for word in Bulgarian', () => {
    const [intro, physical, mental, emotional, care] = practitionerGuide;
    expect(intro.title.bg).toBe('Какво да очакваш по пътя към себе си');
    expect(intro.highlight!.bg).toBe('Не търси пътя навън. Върни се към себе си.');
    expect(physical.title.bg).toBe('Какво може да усетиш в тялото си');
    expect(mental.title.bg).toBe('Какво може да се промени в мислите ти');
    expect(emotional.title.bg).toBe('Какво може да се появи на емоционално ниво');
    expect(care.title.bg).toBe('Какво да направиш, ако усетиш дискомфорт');
    expect(physical.topics![3].text.bg).toBe(
      'При болка, гадене, замайване или необичайно изпотяване прекрати практиката. Ако симптомите продължават или се засилват, потърси медицинска оценка.',
    );
    expect(mental.topics![3].text.bg).toContain('Не приемай всяка реакция за признак на оздравяване и не пренебрегвай симптомите, които изискват внимание.');
    expect(emotional.topics![1].text.bg).toContain('Силните емоции не са задължителна част от практиката и не доказват освобождаване на травма.');
    expect(emotional.topics![3].text.bg).toBe(
      'Ако преживяването стане прекалено интензивно, прекрати практиката. При продължително емоционално страдание или тревожни травматични спомени потърси подкрепа от квалифициран специалист.',
    );
    expect(care.cards!.map((c) => c.title.bg)).toEqual([
      'Почивка',
      'Спокойно дишане',
      'Хидратация',
      'Самонаблюдение',
      'Връзка с общността',
      'По-лека практика',
      'Възстановяване',
      'Постепенно завръщане',
    ]);
    expect(care.warning!.title.bg).toBe('Важно');
    expect(care.warning!.text.bg).toBe(
      'При силна болка в гърдите, затруднено дишане, припадък или внезапни неврологични симптоми потърси спешна медицинска помощ (112). Практиките не заместват медицинската диагностика или лечение.',
    );
  });

  it('keeps every warning in English, with the same meaning', () => {
    const [, physical, , emotional, care] = practitionerGuide;
    expect(physical.topics![3].text.en).toBe(
      'If you experience pain, nausea, dizziness or unusual sweating, stop the practice. If the symptoms persist or get worse, seek medical evaluation.',
    );
    expect(emotional.topics![3].text.en).toContain('seek support from a qualified professional');
    expect(care.warning!.text.en).toBe(
      'If you experience severe chest pain, difficulty breathing, fainting or sudden neurological symptoms, seek emergency medical help (112). The practices do not replace medical diagnosis or treatment.',
    );
  });

  it('publishes the English exactly as the reference translation in Expectations/', () => {
    // The Markdown is hard-wrapped and uses plain quotes; the site uses
    // typographic ones. Compare the words, not the typography.
    const plain = (value: string) =>
      value
        .replace(/[’‘]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\*\*/g, '')
        .replace(/\n>\s?/g, ' ')
        .replace(/\s+/g, ' ');
    const markdown = plain(readFileSync(join(__dirname, '..', '..', 'Expectations', 'KUKO_WAY_what-to-expect_EN.md'), 'utf8'));
    for (const section of practitionerGuide) {
      const texts = [
        section.title,
        ...(section.paragraphs ?? []),
        ...(section.topics ?? []).flatMap((t) => [t.title, t.text]),
        ...(section.cards ?? []).flatMap((c) => [c.title, c.text]),
        ...(section.highlight ? [section.highlight] : []),
        ...(section.warning ? [section.warning.text] : []),
      ];
      for (const text of texts) expect(markdown, text.en).toContain(plain(text.en!));
    }
  });

  it('uses unique lowercase section anchors, none taken by the handbook part', () => {
    const anchors = [...practitionerGuide.map((s) => s.id), GUIDE_HANDBOOK_ANCHOR];
    expect(new Set(anchors).size).toBe(anchors.length);
    for (const anchor of anchors) expect(anchor).toMatch(/^[a-z-]+$/);
  });

  it('lives on the Start Here "What to Expect" step', () => {
    expect(START_HERE_SECTION_IDS).toContain(WHAT_TO_EXPECT_ID);
    const chapter = startHereSections.find((s) => s.id === WHAT_TO_EXPECT_ID)!;
    expect(handbookSectionHref(chapter)).toBe(WHAT_TO_EXPECT_HREF);
  });
});

describe('the "What to Expect" handbook chapter', () => {
  it('stays exactly as transcribed (the guide is added beside it, never into it)', () => {
    const chapter = startHereSections.find((s) => s.id === WHAT_TO_EXPECT_ID);
    const hash = createHash('sha256').update(JSON.stringify(chapter)).digest('hex');
    expect(hash).toBe('b403fea33df6f7aa1139e9797255e7cb236b75173885e150669ab8e2472f3586');
  });
});
