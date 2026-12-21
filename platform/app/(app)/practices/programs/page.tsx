import type { Metadata } from 'next';
import { Container, EmptyState } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProgramTile } from '@/components/programs/ProgramTile';
import { Disclaimer } from '@/components/practices/Disclaimer';
import { getVisiblePrograms } from '@/modules/programs/service';
import { FutureProductCard } from '@/components/commerce/FutureProductCard';
import { getLocale } from '@/lib/i18n/get-locale';
import { getT } from '@/lib/i18n/dictionaries';

export function generateMetadata(): Metadata {
  const t = getT(getLocale());
  return { title: t('resetPrograms.pageTitle'), description: t('resetPrograms.pageSubtitle') };
}

// The main offering — the monthly membership, announced as "Coming soon"
// (no price, no link, no checkout) — followed by the Reset Programs (1 / 3 /
// 7 / 28 days), each opening its own overview (access to the days is checked
// server-side there, so existing entitlements keep working). No prices are
// shown; nothing on this page can start a checkout.
export default function ProgramsPage() {
  const locale = getLocale();
  const t = getT(locale);
  const programs = getVisiblePrograms();

  return (
    <Container className="flex flex-col gap-8 py-8">
      <PageHeader title={t('resetPrograms.pageTitle')} description={t('resetPrograms.pageSubtitle')} />
      {/* One shared grid: the membership card first, then the programs —
          five equal columns on large desktops, two on tablets, one on phones. */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <FutureProductCard
          id="monthly-membership"
          kindLabel={t('pricing.kinds.SUBSCRIPTION')}
          title={t('pricing.monthlyMembership')}
          stackedHeader={locale === 'bg'}
          t={t}
        />
        {programs.map((program) => (
          <ProgramTile key={program.slug} program={program} locale={locale} t={t} compact />
        ))}
      </div>
      {programs.length === 0 && (
        <EmptyState title={t('resetPrograms.notAvailableTitle')} description={t('resetPrograms.notAvailableDesc')} />
      )}
      <Disclaimer t={t} />
    </Container>
  );
}
