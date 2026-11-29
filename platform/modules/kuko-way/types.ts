// KUKO WAY content model. Source: KUKO_WAY_Fascial_Maneuvers_BG.docx (the
// approved handbook). Content is Bulgarian-first — `en` fields are only
// populated once an approved translation exists (Prompt2 Day 2 spec: do not
// machine-translate the handbook). Never invent values for optional fields
// such as duration or benefits when the source doesn't provide them.
import type { Locale } from '@/lib/i18n/locale';

export type LocalizedText = {
  bg: string;
  en?: string;
};

export function localize(text: LocalizedText | undefined, locale: Locale): { value: string; isFallback: boolean } {
  if (!text) return { value: '', isFallback: false };
  if (locale === 'en' && text.en) return { value: text.en, isFallback: false };
  return { value: text.bg, isFallback: locale === 'en' };
}

export type PracticeCategory = 'reset' | 'full-body' | 'organ-reset' | 'closing';

export interface InstructionGroup {
  // `label` distinguishes bilateral sequences ("Част 1" / "Част 2") — omitted
  // when a practice has a single unbroken sequence.
  label?: LocalizedText;
  steps: LocalizedText[];
}

export interface Practice {
  id: string;
  slug: string;
  category: PracticeCategory;
  order: number;
  title: LocalizedText;
  summary?: LocalizedText;
  intro?: LocalizedText[];
  benefits?: LocalizedText[];
  instructions?: InstructionGroup[];
  safetyNote?: LocalizedText;
  parentId?: string;
  childIds?: string[];
}

// One handbook paragraph. `list` marks an item of a numbered or bulleted list
// in the source document; consecutive items of the same kind render as one
// list. Structure only — the text stays exactly as transcribed.
export type HandbookParagraph = LocalizedText & {
  list?: 'ordered' | 'bullet';
};

export interface StartHereSubsection {
  title: LocalizedText;
  paragraphs: HandbookParagraph[];
}

export interface StartHereSection {
  id: string;
  slug: string;
  order: number;
  title: LocalizedText;
  paragraphs?: HandbookParagraph[];
  subsections?: StartHereSubsection[];
  // Website-only listing summary (content/start-here-summaries.ts) — not
  // handbook text. Set only on Start Here chapters, shown only on its index.
  summary?: LocalizedText;
}

// External YouTube content (KUKO WAY's own channel), embedded rather than
// hosted — not part of the handbook, so titles are the real video titles as
// published, not handbook transcriptions.
export interface FreeVideo {
  id: string;
  youtubeId: string;
  order: number;
  title: LocalizedText;
}

// The Practice hub's "About the practice" block — the introduction and the
// headed sections of the client's Fascial Maneuvers brochure. Brochure copy,
// not a handbook chapter (content/start-here.ts stays the handbook's source).
export interface PracticeSection {
  id: string;
  title: LocalizedText;
  paragraphs: LocalizedText[];
}

// The practitioner's guide "What to Expect on Your Journey Back to Yourself"
// (content/practitioner-guide.ts) — the client's own document, shown on the
// Start Here "What to Expect" step above the handbook chapter. Not handbook
// text: the chapter itself (content/start-here.ts) is unchanged.
export interface GuideTopic {
  title: LocalizedText;
  text: LocalizedText;
  // A phrase inside `text` (in both languages) shown as a link to a page.
  link?: { text: LocalizedText; href: string };
}

export type PractitionerGuideSectionId = 'introduction' | 'physical' | 'mental' | 'emotional' | 'discomfort';

export interface PractitionerGuideSection {
  // Also the section's in-page anchor (#physical, #discomfort, …).
  id: PractitionerGuideSectionId;
  // The source page's small label above the heading ("ФИЗИЧЕСКО НИВО").
  eyebrow: LocalizedText;
  // The source page's footer label ("Физическо ниво"), used for the in-page
  // navigation.
  navLabel: LocalizedText;
  title: LocalizedText;
  paragraphs?: LocalizedText[];
  // Headed paragraphs (the physical, mental and emotional pages).
  topics?: GuideTopic[];
  // The care recommendations, shown as cards.
  cards?: GuideTopic[];
  // The page's highlighted closing line.
  highlight?: LocalizedText;
  // The emergency note, shown as a warning.
  warning?: { title: LocalizedText; text: LocalizedText };
}

export interface PracticeOverview {
  intro: LocalizedText;
  sections: PracticeSection[];
  // Shown with the section's photo: the quote above it, the welcome note below.
  quote: LocalizedText;
  welcome: { title: LocalizedText; text: LocalizedText };
}
