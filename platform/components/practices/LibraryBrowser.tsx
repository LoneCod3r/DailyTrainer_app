'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clsx } from '@/lib/clsx';
import { Card, EmptyState } from '@/components/ui';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import type { DictKey } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/locale';
import { localize, type Practice, type StartHereSection } from '@/modules/kuko-way/types';
import type { ResetProgram } from '@/modules/programs/types';
import { isLibraryGuide, learnChapterHref, libraryGuideHref } from '@/modules/kuko-way/handbook';
import {
  excerptKey,
  librarySearchHref,
  normalizeSearchText,
  resultNumberStarts,
  resultsCountKey,
  searchLibrary,
  type Excerpt,
  type LibraryArticle,
} from '@/modules/kuko-way/search';
import { SearchExcerpt } from './SearchExcerpt';

type Category = 'all' | 'guides' | 'practices' | 'articles';

// Search-result numbers: plain sans digits so "1" can't read as "I" (the
// serif display face uses old-style figures). Browsing keeps the serif "01".
const RESULT_NUMBER = 'w-8 shrink-0 text-sm font-medium tabular-nums text-ink-400 sm:w-10 sm:text-base';

function stepCountOf(practice: Practice): number | undefined {
  return practice.instructions?.reduce((n, group) => n + group.steps.length, 0);
}

// The "Guides" banner heading the Library. Its title is part of the artwork, so
// each locale gets its own rendition (sources/credits:
// public/images/learn/CREDITS.md). Give a replaced image a new file name:
// optimised copies are cached by URL.
const GUIDES_BANNER: Record<Locale, string> = {
  bg: '/images/learn/guides-bg.webp',
  en: '/images/learn/guides-en.webp',
};

function GroupHeader({ label, description }: { label: string; description?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-link sm:text-sm">{label}</h2>
      {description && <p className="font-serif text-xl text-ink-900 sm:text-2xl">{description}</p>}
    </div>
  );
}

// Library's search + category browsing. Content is small and static (Day 2
// scope explicitly says "do not overbuild filtering") so this filters
// client-side over data already fetched server-side — no search API needed.
//
// The Library lists practical resources: guides, practices and, once any are
// published, articles. Learn chapters and programs have their own pages and
// are never browsed here; they appear only as labelled results of a search on
// the All tab, because the site's search box opens this page.
//
// An editorial "archive index" rather than a card grid: a numbered list for
// the guides, a single featured practice + compact scan list for Practices —
// kept lighter than the entry-point zones on the main /practices page. Search
// deliberately stays a plain filtered list rather than the editorial
// treatment, since search is a utility flow, not a browsing one.
//
// Matching lives in modules/kuko-way/search.ts: both languages are searched
// whatever the site language, and the Organ Reset sub-practices
// (`subPractices`) only ever appear as search results, never while browsing.
export function LibraryBrowser({
  practices,
  subPractices = [],
  sections,
  articles,
  programs,
  initialQuery = '',
}: {
  practices: Practice[];
  subPractices?: Practice[];
  sections: StartHereSection[];
  articles: LibraryArticle[];
  programs: ResetProgram[];
  initialQuery?: string;
}) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<Category>('all');

  // The URL's `?q=` is the source of truth. When it changes from outside
  // (header search, Back/Forward), adopt it and go back to the All tab. When
  // the change is one this field requested, keep whatever the visitor has
  // typed since, so a quick keystroke isn't overwritten by the round trip.
  const requestedQuery = useRef<string | null>(null);
  useEffect(() => {
    const ownRequest = requestedQuery.current === initialQuery;
    requestedQuery.current = null;
    if (ownRequest) return;
    setQuery(initialQuery);
    setCategory('all');
  }, [initialQuery]);

  function syncUrl(value: string) {
    requestedQuery.current = value.trim();
    router.replace(librarySearchHref(value), { scroll: false });
  }

  function handleChange(value: string) {
    setQuery(value);
    // Clearing the field ends the search: back to browsing, without `?q=`.
    if (!value.trim()) {
      setCategory('all');
      if (initialQuery) syncUrl('');
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCategory('all');
    if (query.trim() !== initialQuery) syncUrl(query);
  }

  const q = normalizeSearchText(query);

  const {
    practices: filteredPractices,
    sections: filteredSections,
    articles: filteredArticles,
    programs: filteredPrograms,
    excerpts,
  } = useMemo(
    () => searchLibrary({ practices, subPractices, sections, articles, programs }, q, locale),
    [practices, subPractices, sections, articles, programs, q, locale],
  );

  const guides = filteredSections.filter((s) => isLibraryGuide(s.id));
  const learnChapters = filteredSections.filter((s) => !isLibraryGuide(s.id));
  const totalResults =
    filteredSections.length + filteredPractices.length + filteredArticles.length + filteredPrograms.length;
  const all = category === 'all';
  const visible = {
    guides: all || category === 'guides',
    practices: all || category === 'practices',
    articles: all || category === 'articles',
    learn: all,
    programs: all,
  };
  // While searching, every visible result is numbered 1, 2, 3… in display order.
  const starts = resultNumberStarts(
    {
      guides: guides.length,
      practices: filteredPractices.length,
      articles: filteredArticles.length,
      learn: learnChapters.length,
      programs: filteredPrograms.length,
    },
    visible,
  );

  const categories: { id: Category; labelKey: DictKey }[] = [
    { id: 'all', labelKey: 'library.categoryAll' },
    { id: 'guides', labelKey: 'library.categoryGuides' },
    { id: 'practices', labelKey: 'library.categoryPractices' },
    // No empty tab while nothing is published.
    ...(articles.length > 0 ? [{ id: 'articles' as const, labelKey: 'library.categoryArticles' as const }] : []),
  ];

  // The featured practice is only shown while browsing (not while searching,
  // where a plain filtered list is more useful than an editorial treatment).
  const featured = !q ? filteredPractices[0] : undefined;
  const featuredSummary = featured?.intro?.[0] ? localize(featured.intro[0], locale).value : undefined;
  const featuredSteps = featured ? stepCountOf(featured) : undefined;

  return (
    <div className="flex flex-col gap-10 sm:gap-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0">
          <div className="flex w-max gap-6 border-b border-sand-200 sm:w-auto">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                aria-pressed={category === cat.id}
                className={clsx(
                  'shrink-0 border-b-2 pb-2.5 text-sm font-medium uppercase tracking-wide transition-colors',
                  category === cat.id ? 'border-link text-link' : 'border-transparent text-ink-400 hover:text-ink-700',
                )}
              >
                {t(cat.labelKey)}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-sm">
          <input
            type="search"
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={t('library.searchPlaceholder')}
            className="w-full max-w-sm border-b border-sand-200 bg-transparent px-1 py-2 text-sm text-ink-900 placeholder:text-ink-300 focus:border-link focus:outline-none"
          />
        </form>
      </div>

      {/* Browsing only, so search results start right below the field. The
          whole image, never cropped; max-w-xl is 648px at the site's 18px root
          font size. */}
      {!q && (
        <Image
          src={GUIDES_BANNER[locale]}
          alt={t('library.guidesBannerAlt')}
          width={1747}
          height={900}
          priority
          sizes="(min-width: 702px) 648px, 100vw"
          className="block h-auto w-full max-w-xl rounded-2xl"
          data-testid="library-guides-banner"
        />
      )}

      {q && (
        <p className="text-sm text-ink-500">
          {t(resultsCountKey(totalResults), { count: totalResults })}
        </p>
      )}

      {q && totalResults === 0 ? (
        <EmptyState title={t('library.noResultsTitle')} description={t('library.noResultsDesc')} />
      ) : (
        <div className="flex flex-col gap-12 sm:gap-16">
          {visible.guides && guides.length > 0 && (
            <section className="flex flex-col gap-5" data-testid="library-guides">
              <GroupHeader label={t('library.categoryGuides')} description={t('library.guidesDesc')} />
              <ChapterList chapters={guides} hrefOf={libraryGuideHref} excerpts={excerpts} firstNumber={q ? starts.guides : undefined} />
            </section>
          )}

          {visible.practices && filteredPractices.length > 0 && (
            <section className="flex flex-col gap-6">
              <div className="flex flex-col gap-1">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-link sm:text-sm">
                  {t('library.categoryPractices')}
                </h2>
                <p className="font-serif text-xl text-ink-900 sm:text-2xl">{t('practices.libraryDesc')}</p>
              </div>

              {featured && (
                <Link href={`/practices/${featured.slug}`} className="group block">
                  <Card className="flex flex-col gap-4 p-6 transition-shadow hover:shadow-soft sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-8">
                    <div className="flex min-w-0 flex-col gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-link">
                        {t('library.categoryPractices')}
                      </span>
                      <h3 className="font-serif text-xl text-ink-900 sm:text-2xl">
                        {localize(featured.title, locale).value}
                      </h3>
                      {featuredSummary && <p className="max-w-lg text-sm text-ink-500">{featuredSummary}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      {featuredSteps ? (
                        <span className="text-xs text-ink-400">
                          {featuredSteps} {t('common.steps')}
                        </span>
                      ) : null}
                      <span
                        aria-hidden="true"
                        className="text-lg font-medium text-link motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </div>
                  </Card>
                </Link>
              )}

              <div className="flex flex-col gap-3">
                {!q && (
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                    {t('feelBetterNow.allPractices')}
                  </p>
                )}
                <ul className="flex list-none flex-col divide-y divide-sand-100">
                  {filteredPractices.map((practice, index) => {
                    const steps = stepCountOf(practice);
                    return (
                      <li key={practice.id}>
                        <Link
                          href={`/practices/${practice.slug}`}
                          className="group flex items-center justify-between gap-4 py-3"
                        >
                          <span className="flex min-w-0 items-center gap-4">
                            {q && <span className={RESULT_NUMBER}>{starts.practices + index}</span>}
                            <span className="min-w-0">
                              <span className="block text-sm text-ink-900 group-hover:text-link sm:text-base">
                                {localize(practice.title, locale).value}
                              </span>
                              {excerpts[excerptKey('practice', practice.slug)] && (
                                <SearchExcerpt excerpt={excerpts[excerptKey('practice', practice.slug)]} />
                              )}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-3 text-xs text-ink-400">
                            {steps ? (
                              <span>
                                {steps} {t('common.steps')}
                              </span>
                            ) : null}
                            <span
                              aria-hidden="true"
                              className="text-link transition-transform motion-safe:group-hover:translate-x-1"
                            >
                              →
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          )}

          {visible.articles && filteredArticles.length > 0 && (
            <section className="flex flex-col gap-5" data-testid="library-articles">
              <div className="flex items-end justify-between gap-3">
                <GroupHeader label={t('library.categoryArticles')} />
                <Link href="/blog" className="shrink-0 text-sm font-medium text-link hover:underline">
                  {t('library.viewAllArticles')} →
                </Link>
              </div>
              <ul className="flex list-none flex-col divide-y divide-sand-100">
                {filteredArticles.map((article, index) => (
                  <li key={article.slug}>
                    <Link href={`/blog/${article.slug}`} className="group flex items-center gap-4 py-3.5 sm:py-4">
                      {q && <span className={RESULT_NUMBER}>{starts.articles + index}</span>}
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-ink-900 group-hover:text-link sm:text-base">{article.title}</span>
                        {article.excerpt && (
                          <span className="mt-1 block text-sm leading-relaxed text-ink-500">{article.excerpt}</span>
                        )}
                      </span>
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-link opacity-70 transition-transform motion-safe:group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Search only: found elsewhere on the site. */}
          {visible.learn && learnChapters.length > 0 && (
            <section className="flex flex-col gap-5" data-testid="library-results-learn">
              <GroupHeader label={t('nav.learn')} description={t('learn.pageSubtitle')} />
              <ChapterList chapters={learnChapters} hrefOf={learnChapterHref} excerpts={excerpts} firstNumber={starts.learn} />
            </section>
          )}

          {visible.programs && filteredPrograms.length > 0 && (
            <section className="flex flex-col gap-5" data-testid="library-results-programs">
              <GroupHeader label={t('library.categoryPrograms')} description={t('resetPrograms.pageSubtitle')} />
              <ul className="flex list-none flex-col divide-y divide-sand-100">
                {filteredPrograms.map((program, index) => (
                  <li key={program.slug}>
                    <Link
                      href={`/practices/programs/${program.slug}`}
                      className="group flex items-center justify-between gap-4 py-3.5 sm:py-4"
                    >
                      <span className="flex min-w-0 items-center gap-4">
                        {q && <span className={RESULT_NUMBER}>{starts.programs + index}</span>}
                        <span className="min-w-0">
                          <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                            <span className="shrink-0 text-sm font-semibold text-ink-900 group-hover:text-link sm:text-base">
                              {localize(program.title, locale).value}
                            </span>
                            <span className="text-sm text-ink-500">
                              {program.lengthDays === 1
                                ? t('resetPrograms.oneDay')
                                : t('resetPrograms.days', { count: program.lengthDays })}
                            </span>
                          </span>
                          {excerpts[excerptKey('program', program.slug)] && (
                            <SearchExcerpt excerpt={excerpts[excerptKey('program', program.slug)]} />
                          )}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-link transition-transform motion-safe:group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

// Handbook chapters as a numbered list: "01" while browsing, or running result
// numbers from `firstNumber` while searching.
function ChapterList({
  chapters,
  hrefOf,
  excerpts,
  firstNumber,
}: {
  chapters: StartHereSection[];
  hrefOf: (section: StartHereSection) => string;
  excerpts: Record<string, Excerpt>;
  firstNumber?: number;
}) {
  const { locale } = useLocale();
  const searching = firstNumber !== undefined;
  return (
    <ol className="flex list-none flex-col divide-y divide-sand-100">
      {chapters.map((section, index) => {
        const excerpt = excerpts[excerptKey('section', section.slug)];
        return (
          <li key={section.id}>
            <Link href={hrefOf(section)} className="group flex items-center gap-4 py-3.5 sm:py-4">
              <span className={searching ? RESULT_NUMBER : 'w-8 shrink-0 font-serif text-base text-ink-300 sm:w-10 sm:text-lg'}>
                {searching ? firstNumber + index : String(index + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-ink-900 group-hover:text-link sm:text-base">
                  {localize(section.title, locale).value}
                </span>
                {excerpt && <SearchExcerpt excerpt={excerpt} />}
              </span>
              <span
                aria-hidden="true"
                className="shrink-0 text-link opacity-70 transition-transform motion-safe:group-hover:translate-x-1"
              >
                →
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
