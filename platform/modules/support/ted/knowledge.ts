// Ted's knowledge base: every piece of public KUKO WAY content the site
// publishes as static text, split into quotable chunks, each with the page it
// is on, where it comes from in the code and how authoritative it is. Read
// straight from the content modules and the interface dictionaries (no second
// copy to keep in sync). Built once, in the browser, when the chat's search
// is loaded.
//
// Sources (see inventory.ts for the full coverage matrix):
//   • the practitioner's guide, content/practitioner-guide.ts — the client's
//     current, authoritative guidance on what to expect and on safety;
//   • the beginner's handbook, content/start-here.ts (Start Here and Learn);
//   • the practices, content/practices.ts — intro, benefits, steps and
//     safety note, exactly what each practice page shows;
//   • the practice overview, content/practice-overview.ts (Practice hub);
//   • the Start Here summaries, content/start-here-summaries.ts;
//   • the page copy of public sections (lib/i18n/dictionaries): what each
//     page is for, as the page itself says it;
//   • the free videos' published titles, content/free-videos.ts (listed
//     only when videos are asked about, never quoted as an answer).
// Never indexed: prices and the Reset Programs (the FAQ answers those from
// the catalog under the feature flags), legal texts (linked, not quoted),
// account data, internal docs, and content stored in the database (articles,
// courses, meetings, discussions), which only the pages themselves can list.
import bg from '@/lib/i18n/dictionaries/bg';
import en from '@/lib/i18n/dictionaries/en';
import { handbookSectionHref, START_HERE_SECTION_IDS, WHAT_TO_EXPECT_HREF } from '@/modules/kuko-way/handbook';
import { practiceOverview } from '@/modules/kuko-way/content/practice-overview';
import { startHereSummaries } from '@/modules/kuko-way/content/start-here-summaries';
import { getAllPractices, getFreeVideos, getHandbookSections, getPractitionerGuide } from '@/modules/kuko-way/service';
import { localize, type HandbookParagraph, type LocalizedText, type Practice } from '@/modules/kuko-way/types';
import type { Text } from './text';

export const both = (value: LocalizedText): Text => ({ bg: localize(value, 'bg').value, en: localize(value, 'en').value });
const pair = (bgText: string, enText: string): Text => ({ bg: bgText, en: enText });

// How much a chunk can be relied on when sources overlap. The practitioner's
// guide is the latest client-approved guidance and takes precedence over the
// older handbook where they differ (editorial decision, 29.11.2026).
export const AUTHORITY = {
  guide: 4,
  practiceSafety: 4,
  handbook: 3,
  practice: 3,
  overview: 2,
  summary: 1,
  page: 1,
} as const;

export type ChunkKind =
  | 'guide'
  | 'handbook'
  | 'practice-intro'
  | 'practice-benefits'
  | 'practice-steps'
  | 'practice-safety'
  | 'overview'
  | 'summary'
  | 'page';

export type Chunk = {
  id: string;
  // Where the text comes from in the code, for tests and maintenance.
  source: string;
  kind: ChunkKind;
  authority: number;
  // Safety guidance: stop instructions, warnings, medical notes.
  safety: boolean;
  title: Text;
  text: Text;
  href: string;
  // The practice, page or chapter this chunk belongs to.
  entity: string;
  // Search weight: step lists repeat the same words in every practice, so
  // they count less than descriptions.
  weight: number;
};

const SAFETY_TEXT = /прекрат|не продължав|медицинск|спешн|112|stop the practice|do not continue|don’t continue|medical|emergency/i;

// ---------------------------------------------------------------------------
// Builders

function handbookChunks(): Chunk[] {
  const out: Chunk[] = [];
  for (const section of getHandbookSections()) {
    const href = handbookSectionHref(section);
    const groups: { title: LocalizedText; paragraphs: HandbookParagraph[] | undefined }[] = [
      { title: section.title, paragraphs: section.paragraphs },
      ...(section.subsections ?? []).map((sub) => ({ title: sub.title, paragraphs: sub.paragraphs })),
    ];
    groups.forEach((group, g) => {
      // Consecutive list items read as one chunk ("Our Beliefs").
      const runs: HandbookParagraph[][] = [];
      for (const p of group.paragraphs ?? []) {
        const last = runs[runs.length - 1];
        if (p.list && last?.[0].list && !SAFETY_TEXT.test(p.bg) && !SAFETY_TEXT.test(last[last.length - 1].bg)) last.push(p);
        else runs.push([p]);
      }
      runs.forEach((run, r) => {
        const text = pair(run.map((p) => localize(p, 'bg').value).join(' '), run.map((p) => localize(p, 'en').value).join(' '));
        out.push({
          id: `handbook:${section.id}:${g}:${r}`,
          source: `content/start-here.ts › ${section.id}${g > 0 ? ` › ${localize(group.title, 'en').value}` : ''}`,
          kind: 'handbook',
          authority: AUTHORITY.handbook,
          safety: SAFETY_TEXT.test(text.bg),
          title: both(group.title),
          text,
          href,
          entity: `chapter:${section.id}`,
          weight: 1,
        });
      });
    });
  }
  return out;
}

export const practiceHref = (p: Practice) => `/practices/${p.slug}`;

function practiceChunks(): Chunk[] {
  const out: Chunk[] = [];
  for (const practice of getAllPractices()) {
    const base = {
      source: `content/practices.ts › ${practice.id}`,
      title: both(practice.title),
      href: practiceHref(practice),
      entity: `practice:${practice.id}`,
    };
    (practice.intro ?? []).forEach((p, i) =>
      out.push({ ...base, id: `practice:${practice.slug}:intro:${i}`, kind: 'practice-intro', authority: AUTHORITY.practice, safety: false, text: both(p), weight: 1 }),
    );
    if (practice.benefits?.length) {
      out.push({
        ...base,
        id: `practice:${practice.slug}:benefits`,
        kind: 'practice-benefits',
        authority: AUTHORITY.practice,
        safety: false,
        text: pair(practice.benefits.map((b) => localize(b, 'bg').value).join(' '), practice.benefits.map((b) => localize(b, 'en').value).join(' ')),
        weight: 1,
      });
    }
    (practice.instructions ?? []).forEach((group, g) =>
      out.push({
        ...base,
        id: `practice:${practice.slug}:steps:${g}`,
        kind: 'practice-steps',
        authority: AUTHORITY.practice,
        safety: false,
        text: pair(group.steps.map((s) => localize(s, 'bg').value).join(' '), group.steps.map((s) => localize(s, 'en').value).join(' ')),
        weight: 0.35,
      }),
    );
    if (practice.safetyNote) {
      out.push({
        ...base,
        id: `practice:${practice.slug}:safety`,
        kind: 'practice-safety',
        authority: AUTHORITY.practiceSafety,
        safety: true,
        text: both(practice.safetyNote),
        weight: 1,
      });
    }
  }
  return out;
}

function overviewChunks(): Chunk[] {
  const base = { source: 'content/practice-overview.ts', kind: 'overview' as const, authority: AUTHORITY.overview, safety: false, href: '/practices', entity: 'page:practice', weight: 1 };
  const out: Chunk[] = [
    { ...base, id: 'overview:intro', source: `${base.source} › intro`, title: both({ bg: bg.practices.aboutTitle, en: en.practices.aboutTitle }), text: both(practiceOverview.intro) },
    {
      ...base,
      id: 'overview:welcome',
      source: `${base.source} › welcome`,
      title: both(practiceOverview.welcome.title),
      text: pair(`${localize(practiceOverview.welcome.title, 'bg').value}. ${localize(practiceOverview.welcome.text, 'bg').value}`, `${localize(practiceOverview.welcome.title, 'en').value}. ${localize(practiceOverview.welcome.text, 'en').value}`),
    },
  ];
  practiceOverview.sections.forEach((section) => {
    section.paragraphs.forEach((p, i) => {
      out.push({ ...base, id: `overview:${section.id}:${i}`, source: `${base.source} › ${section.id}`, title: both(section.title), text: both(p) });
    });
  });
  return out;
}

// The guide: one chunk per paragraph, headed topic, care card, highlighted
// line and the emergency note, each linked to its section's anchor.
function guideChunks(): Chunk[] {
  const out: Chunk[] = [];
  for (const section of getPractitionerGuide()) {
    const items: { title: LocalizedText; text: LocalizedText; safety?: boolean }[] = [
      ...(section.paragraphs ?? []).map((text) => ({ title: section.title, text })),
      ...(section.topics ?? []),
      ...(section.cards ?? []),
      ...(section.highlight ? [{ title: section.title, text: section.highlight }] : []),
      ...(section.warning ? [{ title: section.title, text: section.warning.text, safety: true }] : []),
    ];
    items.forEach((item, i) => {
      const text = both(item.text);
      out.push({
        id: `guide:${section.id}:${i}`,
        source: `content/practitioner-guide.ts › ${section.id}`,
        kind: 'guide',
        authority: AUTHORITY.guide,
        safety: item.safety === true || SAFETY_TEXT.test(text.bg) || section.id === 'discomfort',
        title: both(item.title),
        text,
        href: `${WHAT_TO_EXPECT_HREF}#${section.id}`,
        entity: `guide:${section.id}`,
        weight: 1,
      });
    });
  }
  return out;
}

function summaryChunks(): Chunk[] {
  const sections = getHandbookSections();
  return START_HERE_SECTION_IDS.map((id) => {
    const section = sections.find((s) => s.id === id)!;
    return {
      id: `summary:${id}`,
      source: `content/start-here-summaries.ts › ${id}`,
      kind: 'summary' as const,
      authority: AUTHORITY.summary,
      safety: false,
      title: both(section.title),
      text: both(startHereSummaries[id]),
      href: handbookSectionHref(section),
      entity: `chapter:${id}`,
      weight: 0.8,
    };
  });
}

// ---------------------------------------------------------------------------
// Site pages: what each public section is for, in the page's own words (its
// title and description from the dictionaries). `names` are the ways a
// visitor may call it; `facts` the page copy Ted can quote about it.

type DictPick = (d: typeof en) => string;
const t = (pick: DictPick): Text => ({ bg: pick(bg as unknown as typeof en), en: pick(en) });

export type SitePage = {
  id: string;
  href: string;
  title: Text;
  names: Text[];
  facts: Text[];
  // Content stored in the database (articles, courses, meetings,
  // discussions): Ted can't see the current items and says so.
  dynamic?: boolean;
};

export const SITE_PAGES: SitePage[] = [
  {
    id: 'practice',
    href: '/practices',
    title: t((d) => d.practices.pageTitle),
    names: [t((d) => d.practices.pageTitle), pair('раздел практика', 'practice section'), pair('практика хъб', 'practice hub')],
    facts: [t((d) => d.practices.pageSubtitle), t((d) => d.practices.disclaimerNote)],
  },
  {
    id: 'start-here',
    href: '/practices/start-here',
    title: t((d) => d.startHere.title),
    names: [t((d) => d.startHere.title), pair('наръчник за начинаещи', 'beginner guide'), pair('наръчника за начинаещи', 'beginners guide')],
    facts: [t((d) => d.startHere.subtitle), t((d) => d.practices.startHereDesc)],
  },
  {
    id: 'feel-better-now',
    href: '/practices/feel-better-now',
    title: t((d) => d.feelBetterNow.title),
    names: [t((d) => d.feelBetterNow.title), pair('почувствай се по-добре', 'feel better')],
    facts: [t((d) => d.practices.feelBetterNowDesc), t((d) => d.feelBetterNow.subtitle), t((d) => d.feelBetterNow.flowLabel)],
  },
  {
    id: 'library',
    href: '/practices/library',
    title: t((d) => d.library.title),
    names: [t((d) => d.library.title), pair('библиотеката', 'the library')],
    facts: [t((d) => d.library.subtitle), t((d) => d.practices.libraryDesc), t((d) => d.library.handbookDesc)],
  },
  {
    id: 'free-videos',
    href: '/practices/free-videos',
    title: t((d) => d.freeVideos.title),
    names: [t((d) => d.freeVideos.title), pair('видеа', 'videos'), pair('видео', 'video'), pair('ютюб', 'youtube')],
    facts: [t((d) => d.freeVideos.subtitle)],
  },
  {
    id: 'learn',
    href: '/learn',
    title: t((d) => d.learn.pageTitle),
    names: [t((d) => d.learn.pageTitle), pair('раздел знание', 'learn section')],
    facts: [t((d) => d.learn.pageSubtitle)],
  },
  {
    id: 'journey',
    href: '/journey',
    title: t((d) => d.nav.journey),
    names: [t((d) => d.nav.journey), t((d) => d.journey.pageTitle)],
    facts: [t((d) => d.journey.pageSubtitle), t((d) => d.journey.accountInviteDesc), t((d) => d.journey.deviceNote), t((d) => d.journey.notesPrivate)],
  },
  {
    // The practice player every practice page opens (its own screen texts).
    id: 'practice-session',
    href: '/practices/feel-better-now',
    title: t((d) => d.practiceSession.inProgress),
    names: [pair('сесия', 'session'), pair('таймер', 'timer')],
    facts: [
      t((d) => d.practiceSession.beforeLead),
      t((d) => d.practiceSession.afterLead),
      t((d) => d.practiceSession.noticePrivate),
      t((d) => d.practiceSession.accountInvite),
    ],
  },
  {
    id: 'community',
    href: '/community',
    title: t((d) => d.community.title),
    names: [t((d) => d.community.title), pair('общността', 'the community')],
    facts: [t((d) => d.community.subtitle), t((d) => d.community.discussionsDesc), t((d) => d.community.coursesDesc), t((d) => d.community.meetingsDesc)],
  },
  {
    id: 'discussions',
    href: '/community/discussions',
    title: t((d) => d.discussions.pageTitle),
    names: [t((d) => d.discussions.pageTitle), pair('форум', 'forum'), pair('дискусия', 'discussion')],
    facts: [t((d) => d.community.discussionsDesc), t((d) => d.discussions.createSubtitle)],
    dynamic: true,
  },
  {
    id: 'courses',
    href: '/community/courses',
    title: t((d) => d.courses.pageTitle),
    names: [t((d) => d.courses.pageTitle), pair('курс', 'course')],
    facts: [t((d) => d.courses.pageSubtitle)],
    dynamic: true,
  },
  {
    id: 'meetings',
    href: '/community/meetings',
    title: t((d) => d.meetings.pageTitle),
    // How visitors ask about live activities ("live online classes"). Never a
    // bare "live", which would read as the start of "liver".
    names: [
      t((d) => d.meetings.pageTitle),
      pair('срещи', 'meetings'),
      pair('среща на живо', 'live session'),
      pair('занимания на живо', 'live classes'),
      pair('събития на живо', 'live events'),
      pair('класове на живо', 'online classes'),
    ],
    facts: [t((d) => d.meetings.pageSubtitle)],
    dynamic: true,
  },
  {
    id: 'blog',
    href: '/blog',
    title: t((d) => d.blog.pageTitle),
    names: [t((d) => d.blog.pageTitle), pair('блог', 'blog'), pair('статии', 'articles'), pair('новини', 'news')],
    facts: [t((d) => d.blog.pageSubtitle)],
    dynamic: true,
  },
  {
    id: 'support-us',
    href: '/account/donation',
    title: t((d) => d.nav.supportUs),
    names: [t((d) => d.nav.supportUs), pair('дарение', 'donation'), pair('даря', 'donate'), pair('подкрепя', 'support kuko')],
    facts: [t((d) => d.account.donation.description), t((d) => d.account.donation.intro), t((d) => d.account.hub.donationDesc)],
  },
];

function pageChunks(): Chunk[] {
  return SITE_PAGES.flatMap((page) =>
    page.facts.map((fact, i) => ({
      id: `page:${page.id}:${i}`,
      source: `lib/i18n/dictionaries › ${page.id}`,
      kind: 'page' as const,
      authority: AUTHORITY.page,
      safety: false,
      title: page.title,
      text: fact,
      href: page.href,
      entity: `page:${page.id}`,
      weight: 0.9,
    })),
  );
}

// ---------------------------------------------------------------------------
// The index

export const CHUNKS: Chunk[] = [
  ...handbookChunks(),
  ...practiceChunks(),
  ...overviewChunks(),
  ...guideChunks(),
  ...summaryChunks(),
  ...pageChunks(),
];

export const chunkById = (id: string): Chunk | undefined => CHUNKS.find((c) => c.id === id);

// The free videos' published titles, in order: listed when videos are asked
// about. Not searchable chunks: a title is a headline, not an answer.
export const VIDEO_TITLES: Text[] = getFreeVideos().map((v) => both(v.title));

// Interface labels reused in answers (the same words the pages show).
export const LABELS = {
  benefits: t((d) => d.practiceDetail.benefits),
  instructions: t((d) => d.practiceDetail.instructions),
  important: t((d) => d.practiceDetail.safetyNote),
  includedResets: t((d) => d.practiceDetail.includedResets),
  disclaimerNote: t((d) => d.practices.disclaimerNote),
  discomfortLink: t((d) => d.practiceDetail.discomfortLink.replace(/\s*→$/, '')),
  guideHandbookNote: t((d) => d.startHere.guideHandbookNote),
  firstPractice: t((d) => d.startHere.goToFirstPractice),
  noMatch: t((d) => d.supportChat.noMatch),
};
