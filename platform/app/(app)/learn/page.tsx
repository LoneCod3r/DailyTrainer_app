import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { getLearnChapters } from '@/modules/kuko-way/service';
import { learnChapterHref } from '@/modules/kuko-way/handbook';
import { localize, type LocalizedText } from '@/modules/kuko-way/types';
import { getLocale } from '@/lib/i18n/get-locale';
import { getT } from '@/lib/i18n/dictionaries';

// Shorter titles for this list only, by chapter id. The chapter's own page,
// previous/next links, search and Ted keep the full title.
const LIST_TITLES: Record<string, LocalizedText> = {
  'evolution-of-training': { bg: 'Развитие на обучението', en: 'Training Development' },
};

export function generateMetadata(): Metadata {
  const t = getT(getLocale());
  return { title: t('learn.pageTitle'), description: t('learn.pageSubtitle') };
}

// Learn hub (KUKO WAY concept §12) — KUKO WAY knowledge: the handbook chapters
// that explain the method, its philosophy and foundations
// (LEARN_CHAPTER_IDS in modules/kuko-way/handbook.ts). Each links to the
// chapter's one page; some of those pages belong to the Start Here path.
// Practical resources and articles are in the Library, videos under the
// Practice menu's "Free Videos", and programs on their own page.
export default function LearnPage() {
  const locale = getLocale();
  const t = getT(locale);
  const sections = getLearnChapters();

  return (
    <Container className="flex flex-col gap-5 py-8 sm:gap-8">
      {/* On phones the subtitle breaks into two even lines. */}
      <div className="max-sm:[&_p]:max-w-[19rem] max-sm:[&_p]:text-balance">
        <PageHeader centered title={t('learn.pageTitle')} description={t('learn.pageSubtitle')} />
      </div>

      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4 sm:gap-6" data-testid="learn-handbook">
        {/* The heading and accent line of a chapter page, centred. On phones
            its size follows the screen width, so it always fits. */}
        <div className="flex flex-col items-center gap-3 text-center">
          <h2 className="font-serif text-[length:min(1.5rem,6.5vw)] leading-tight text-ink-900 sm:text-3xl">{t('learn.chaptersTitle')}</h2>
          <span aria-hidden className="h-0.5 w-10 rounded-full bg-clay-fill" />
        </div>
        {/* A book's contents page. From md up, two columns read top to bottom
            (chapters 1–5 left, 6–10 right). From lg up they are equal, set
            slightly right of centre, and from xl up about one empty column
            apart; a title longer than its column runs on past it instead of
            wrapping. */}
        <ol className="grid md:grid-flow-col md:grid-cols-[auto_auto] md:grid-rows-[repeat(5,auto)] md:justify-center md:gap-x-8 lg:ml-[4.5rem] lg:grid-cols-[13rem_13rem] lg:justify-start lg:gap-x-20 xl:gap-x-[12.5rem]">
          {sections.map((section, index) => (
            <li key={section.id}>
              <Link
                href={learnChapterHref(section)}
                className="group flex items-baseline gap-2.5 py-2 lg:w-max focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                <span className="shrink-0 text-xs font-semibold tabular-nums text-clay">{String(index + 1).padStart(2, '0')}</span>
                <span className="text-balance font-serif text-lg leading-snug text-ink-900 motion-safe:transition-colors group-hover:text-link md:text-base lg:text-lg">
                  {localize(LIST_TITLES[section.id] ?? section.title, locale).value}
                </span>
                {/* Always shown on phones (at the right edge) and tablets, where
                    nothing hovers. Zero width in the columns, so it never affects them. */}
                <span
                  aria-hidden
                  className="ml-auto shrink-0 text-sm text-link motion-safe:transition md:ml-0 md:w-0 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100 motion-safe:lg:group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <div className="flex flex-col items-center gap-3 border-t border-sand-200 pt-5 text-center md:flex-row md:justify-center md:gap-10">
          <p className="text-sm text-ink-500">
            {t('learn.newHere')}{' '}
            <Link href="/practices/start-here" className="font-medium text-link hover:underline">
              {t('nav.startHere')} →
            </Link>
          </p>
          {/* A plain <a>, not Link: Next scrolls to an anchor only once, while the
              loading state (app/(app)/loading.tsx) is still in place of the
              section, so the page would stay at its top. */}
          <p className="text-sm">
            <a href="/practices?from=learn#about-the-practice-title" className="font-medium text-link hover:underline">
              {t('practices.aboutTitle')} →
            </a>
          </p>
        </div>
      </section>
    </Container>
  );
}
