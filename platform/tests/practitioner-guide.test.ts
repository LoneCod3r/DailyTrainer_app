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
import { getPracticeBySlug } from '@/modules/kuko-way/service';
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
    // The one editorial change to the PDF wording: the practice is named as
    // on the site (the PDF says „Орган ресет“), and the name links to it.
    expect(care.cards![5].text.bg).toBe(
      'След отшумяване на дискомфорта опитай седнали маневри или „Рестарт на органите“, ако са подходящи за теб.',
    );
    expect(care.cards![5].link).toEqual({ text: { bg: 'Рестарт на органите', en: 'Organ Reset' }, href: '/practices/restart-na-organite' });
    expect(JSON.stringify(practitionerGuide)).not.toContain('Орган ресет');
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

describe('linked phrases', () => {
  it('appear word for word in their text, in both languages, and link to a practice that exists', () => {
    for (const topic of practitionerGuide.flatMap((s) => [...(s.topics ?? []), ...(s.cards ?? [])])) {
      if (!topic.link) continue;
      expect(topic.text.bg).toContain(topic.link.text.bg);
      expect(topic.text.en).toContain(topic.link.text.en);
      expect(getPracticeBySlug(topic.link.href.replace('/practices/', ''))).toBeDefined();
    }
  });
});

// The guide is the newer, authoritative source (editorial decision,
// 29.11.2026). The handbook's dizziness, pain and nausea sentences in Start
// Here were aligned with it; everything else in those chapters is unchanged.
describe('the handbook agrees with the guide on dizziness, pain and nausea', () => {
  const chapter = (id: string) => startHereSections.find((s) => s.id === id)!;
  const paragraphs = (id: string) => {
    const c = chapter(id);
    return [...(c.paragraphs ?? []), ...(c.subsections ?? []).flatMap((sub) => sub.paragraphs)];
  };
  const find = (id: string, locale: 'bg' | 'en', needle: string) => paragraphs(id).find((p) => p[locale]!.includes(needle));

  it('"What to Expect": dizziness stops the practice', () => {
    expect(find(WHAT_TO_EXPECT_ID, 'bg', 'замайване')!.bg).toBe(
      'Някои хора могат да усетят ускорен пулс. При замайване, нестабилност или усещане, че ще припаднете, прекратете практиката, седнете или легнете безопасно и изчакайте тялото да се успокои.',
    );
    expect(find(WHAT_TO_EXPECT_ID, 'en', 'dizzy')!.en).toBe(
      'Some people may experience an increased heart rate. If you feel dizzy, unstable, or as though you may faint, stop the practice, sit or lie down safely, and wait for your body to settle.',
    );
  });

  it('"What to Expect": pain stops the practice, with no carrying on, and keeps the medical evaluation advice', () => {
    expect(find(WHAT_TO_EXPECT_ID, 'bg', 'прищипване')!.bg).toBe(
      'Ако усетите болка — например остро прищипване, разкъсваща болка или нова силна болка — или изтръпване, прекратете практиката. Не продължавайте през болка. Ако симптомът не отшумява или е тревожен, потърсете медицинска оценка.',
    );
    expect(find(WHAT_TO_EXPECT_ID, 'en', 'pinching')!.en).toBe(
      'If you experience pain — such as a sharp pinching sensation, tearing pain, or new severe pain — or numbness, stop the practice. Do not continue through pain. If the symptom does not subside or is concerning, seek medical evaluation.',
    );
  });

  it('"Tips for Getting Started": dizziness stops the practice', () => {
    expect(find('getting-started-tips', 'bg', 'замайване')!.bg).toBe(
      'Ако почувствате замайване, прекратете практиката. Седнете или легнете безопасно и изчакайте усещането да отмине.',
    );
    expect(find('getting-started-tips', 'en', 'dizzy')!.en).toBe(
      'If you feel dizzy, stop the practice. Sit or lie down safely and wait for the sensation to pass.',
    );
  });

  it('"Tips for Getting Started": the body scan keeps its questions and nausea stops the practice', () => {
    expect(find('getting-started-tips', 'bg', 'сканирайте тялото')!.bg).toBe(
      'Докато ходите между движенията, сканирайте тялото. Чувствате ли се по-леко? Има ли разлика между ляво и дясно? Има ли гадене, енергия, топлина, промяна в дишането? При гадене прекратете практиката.',
    );
    expect(find('getting-started-tips', 'en', 'scan your body')!.en).toBe(
      'While walking between movements, scan your body. Do you feel lighter? Is there a difference between the left and right sides? Is there nausea, energy, warmth, or a change in breathing? If you feel nausea, stop the practice.',
    );
  });

  it('no Start Here chapter keeps the old "stop the maneuver / change position" or "only when unstable" wording', () => {
    const all = startHereSections.map((s) => JSON.stringify(s)).join(' ');
    for (const old of [
      'спрете маневрата',
      'променете позицията',
      'stop the maneuver',
      'change position',
      'Не продължавайте, ако се чувствате нестабилни',
      'Do not continue if you feel unstable',
      'Ако се чувствате нестабилни или имате усещане',
      'If you feel unstable or feel as though you may faint',
    ]) {
      expect(all, old).not.toContain(old);
    }
  });

  it('changes nothing else: both chapters are pinned to their approved state', () => {
    const hash = (id: string) => createHash('sha256').update(JSON.stringify(chapter(id))).digest('hex');
    expect(hash(WHAT_TO_EXPECT_ID)).toBe('4f58a29c611237ea6a3a0daeb239b18a020209cc0db13efd63ddc25648873ffd');
    // Updated for the nausea sentence: with that one sentence removed from
    // both languages, the chapter hashes to the previous pin (ae6619d9…).
    expect(hash('getting-started-tips')).toBe('579b3c23c844b9ae838238d83b6df00a091be7944264a5be98ff8b7a4d5874d3');
  });

  it('leaves the practitioner’s guide itself untouched', () => {
    expect(createHash('sha256').update(JSON.stringify(practitionerGuide)).digest('hex')).toBe(
      '0de1d420109a2804419e7c7a301ae847e5844669898681c705d01b557acd0d01',
    );
  });
});
