import { Container } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { Disclaimer } from '@/components/practices/Disclaimer';
import { LibraryBrowser } from '@/components/practices/LibraryBrowser';
import { getLocale } from '@/lib/i18n/get-locale';
import { getT } from '@/lib/i18n/dictionaries';
import { getTopLevelPractices, getSubPractices, getHandbookSections } from '@/modules/kuko-way/service';
import { getVisiblePrograms } from '@/modules/programs/service';
import { listPublishedContent } from '@/modules/content/content.service';

export default async function LibraryPage({ searchParams }: { searchParams: { q?: string } }) {
  const locale = getLocale();
  const t = getT(locale);
  const initialQuery = searchParams.q ?? '';
  const articles = await listPublishedContent({ type: 'ARTICLE', limit: 100 });

  return (
    <Container className="flex flex-col gap-8 py-8">
      <PageHeader eyebrow={t('nav.practices')} title={t('library.title')} description={t('library.subtitle')} />

      {/* No remount per query: LibraryBrowser follows `initialQuery` itself, so
          clearing the field keeps focus and the URL stays in sync. */}
      <LibraryBrowser
        practices={getTopLevelPractices()}
        subPractices={getSubPractices()}
        sections={getHandbookSections()}
        articles={articles.map(({ slug, title, excerpt }) => ({ slug, title, excerpt: excerpt ?? undefined }))}
        programs={getVisiblePrograms()}
        initialQuery={initialQuery}
      />

      <Disclaimer t={t} />
    </Container>
  );
}
