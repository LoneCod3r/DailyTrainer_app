import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { Container } from '@/components/ui';
import { HandbookSectionArticle } from '@/components/practices/HandbookSectionArticle';
import { PractitionerGuide } from '@/components/practices/PractitionerGuide';
import { getLocale } from '@/lib/i18n/get-locale';
import { getT } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/locale';
import {
  getHandbookSectionBySlug,
  getLearnChapters,
  getPractitionerGuide,
  getStartHereSections,
  getStartHereSectionBySlug,
} from '@/modules/kuko-way/service';
import {
  chapterContext,
  GUIDE_HANDBOOK_ANCHOR,
  handbookSectionHref,
  learnChapterHref,
  START_HERE_PHASES,
  WHAT_TO_EXPECT_ID,
} from '@/modules/kuko-way/handbook';

// The "What to Expect" banner has its title baked into the artwork, so each
// locale gets its own rendition (sources/credits:
// public/images/practices/CREDITS.md). Give a replaced image a new file name:
// optimised copies are cached by URL.
const WHAT_TO_EXPECT_BANNER: Record<Locale, string> = {
  bg: '/images/practices/what-to-expect.png',
  en: '/images/practices/what-to-expect-en.png',
};

export function generateStaticParams() {
  return getStartHereSections().map((s) => ({ slug: s.slug }));
}

// A Start Here chapter (orientation / first steps). Chapters that now live in
// Learn (modules/kuko-way/handbook.ts) permanently redirect to their single
// home there, so older links and bookmarks keep working. Opened from Learn or
// the Library (?from=…), the page shows that context instead of the Start Here
// step.
export default function StartHereSectionPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { from?: string | string[] };
}) {
  const section = getStartHereSectionBySlug(params.slug);
  if (!section) {
    const moved = getHandbookSectionBySlug(params.slug);
    if (moved) permanentRedirect(handbookSectionHref(moved));
    notFound();
  }

  const locale = getLocale();
  const t = getT(locale);
  const context = chapterContext(section.id, searchParams.from);
  const sections = context === 'learn' ? getLearnChapters() : getStartHereSections();
  const index = sections.findIndex((s) => s.id === section.id);
  // "Step 4 of 6 · How to practise" — which part of the journey
  // this chapter belongs to.
  const phase = START_HERE_PHASES.find((p) => p.sectionIds.includes(section.id));
  const step = t('startHere.journeyLabel', { step: index + 1, total: sections.length });
  const surroundings =
    context === 'library'
      ? { backHref: '/practices/library', backLabel: t('library.title'), eyebrow: t('library.categoryGuides') }
      : {
          prev: sections[index - 1],
          next: sections[index + 1],
          ...(context === 'learn'
            ? { backHref: '/learn', backLabel: t('learn.pageTitle'), eyebrow: t('learn.chaptersTitle'), hrefOf: learnChapterHref }
            : {
                backHref: '/practices/start-here',
                backLabel: t('nav.startHere'),
                eyebrow: phase ? `${step} · ${t(phase.labelKey)}` : step,
              }),
        };
  // The last chapter ("What to Expect") closes the sequence: no "next" link —
  // instead a small centred way back to the Start Here index.
  const isLast = !context && index === sections.length - 1;
  // "What to Expect" leads with the client's practitioner's guide — the
  // current, authoritative guidance; the handbook chapter follows under "More
  // from the Handbook", with a note that the guide applies where they differ.
  const withGuide = section.id === WHAT_TO_EXPECT_ID;

  return (
    <Container className="py-8 sm:py-12">
      <HandbookSectionArticle
        section={section}
        locale={locale}
        {...surroundings}
        titleInLead={withGuide}
        lead={
          withGuide ? (
            <>
              {/* The guide's cover: the whole image at the reading column's
                  width, never cropped. It shows the page title itself, so the
                  h1 is for screen readers only (titleInLead) and the image
                  stays decorative (alt=""). `sizes` is in px because the column
                  (max-w-xl) is 648px at the site's 18px root font size. */}
              <Image
                src={WHAT_TO_EXPECT_BANNER[locale]}
                alt=""
                width={1747}
                height={900}
                priority
                sizes="(min-width: 702px) 648px, 100vw"
                className="block h-auto w-full rounded-2xl"
                data-testid="what-to-expect-banner"
              />
              <PractitionerGuide sections={getPractitionerGuide()} locale={locale} t={t} />
            </>
          ) : undefined
        }
        articleHeading={
          withGuide
            ? { id: GUIDE_HANDBOOK_ANCHOR, title: t('startHere.guideHandbookTitle'), note: t('startHere.guideHandbookNote') }
            : undefined
        }
      />
      {isLast && (
        <div className="mx-auto mt-12 flex max-w-xl flex-col items-center gap-4 text-center sm:mt-14">
          <Link
            href="/practices/start-here"
            className="text-sm font-medium text-link hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
          >
            {t('startHere.exploreKukoWay')}
          </Link>
        </div>
      )}
    </Container>
  );
}
