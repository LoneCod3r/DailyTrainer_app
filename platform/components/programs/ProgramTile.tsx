import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { clsx } from '@/lib/clsx';
import { localize } from '@/modules/kuko-way/types';
import { getProgramProduct } from '@/modules/commerce/catalog';
import type { ResetProgram } from '@/modules/programs/types';
import type { Locale } from '@/lib/i18n/locale';
import type { DictKey } from '@/lib/i18n/dictionaries';

// Compact card box shared by the Programs page cards (these tiles and the
// membership FutureProductCard): same padding, centred content and one fixed
// minimum height, tall enough for the longest content in either language, so
// the cards keep the same size when the language changes. Colours and borders
// are added by each card.
export const COMPACT_CARD_CLASS =
  'flex h-full min-h-[14rem] flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-center';

// Cover images for compact tiles (Programs page only), by program slug,
// shown right below the top row in place of the visible title (the image
// carries the program name). Such a tile is taller than a tile without one.
// One banner per language, picked by the active locale: the client-supplied
// Bulgarian banners (unchanged) and English versions of them, identical but
// for the lettering (all 1747×900). The frame trims only thin strips of plain
// background, keeping the logo, lettering and figure whole.
// Give a replaced image a new file name: optimised copies are cached by URL.
const COMPACT_COVERS: Partial<Record<string, { src: Record<Locale, string>; position: string }>> = {
  '1-day': {
    src: { bg: '/images/programs/reset-1-day.png', en: '/images/programs/reset-1-day-en.png' },
    position: 'object-[50%_45%]',
  },
  '3-days': {
    src: { bg: '/images/programs/reset-3-days.png', en: '/images/programs/reset-3-days-en.png' },
    position: 'object-[50%_45%]',
  },
  '7-days': {
    src: { bg: '/images/programs/reset-7-days.png', en: '/images/programs/reset-7-days-en.png' },
    position: 'object-[50%_45%]',
  },
  '28-days': {
    src: { bg: '/images/programs/reset-28-days.png', en: '/images/programs/reset-28-days-en.png' },
    position: 'object-[50%_45%]',
  },
};

// One Reset Program in a list (programs index, Practice hub). Its tagline
// comes from the catalog (modules/commerce/catalog.ts); no price is shown
// (programs are no longer sold through the website). The tile only ever
// links to the program overview — never to a checkout. `compact` (Programs
// page, five cards per row on large desktops) uses COMPACT_CARD_CLASS and a
// smaller type scale; without it the tile is unchanged (Practice hub).
export function ProgramTile({
  program,
  locale,
  t,
  compact = false,
}: {
  program: ResetProgram;
  locale: Locale;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  compact?: boolean;
}) {
  const length = program.lengthDays === 1 ? t('resetPrograms.oneDay') : t('resetPrograms.days', { count: program.lengthDays });
  const product = getProgramProduct(program.slug);
  const phaseNames = program.phases.map((phase) => localize(phase.title, locale).value);
  const cover = compact ? COMPACT_COVERS[program.slug] : undefined;
  // Top: day label and status badge. Body: title, tagline and phases — in
  // compact mode it fills the space between the top row and the action and
  // is centred vertically in it; otherwise everything renders as before.
  const header = (
    <div className={clsx('flex items-center gap-2', compact ? 'flex-wrap justify-center gap-1.5' : 'justify-between')}>
      <span className={clsx('font-semibold uppercase tracking-wide text-clay', compact ? 'text-xs' : 'text-sm')}>{length}</span>{' '}
      {!program.published && <Badge tone="neutral">{t('resetPrograms.previewBadge')}</Badge>}
    </div>
  );
  const body = (
    <>
      <span
        className={clsx(
          'font-serif text-ink-900',
          compact ? 'text-lg leading-snug' : 'text-3xl leading-tight',
          // The cover image already shows the program name, so the title is
          // visually hidden there; screen readers still get it (the image is
          // decorative, alt="") and it stays the link's name in both languages.
          cover && 'sr-only',
        )}
      >
        {localize(program.title, locale).value}
      </span>
      {cover && (
        // Directly below the title, the width of the card's content; 16:9 on
        // the 5-column desktop row (trims only the plain background at the
        // sides), 2:1 elsewhere so the single-card rows (phone, tablet) don't
        // grow too tall.
        <span className="relative my-2 block aspect-[2/1] w-full overflow-hidden rounded-xl xl:aspect-[16/9]">
          <Image
            src={cover.src[locale]}
            alt=""
            fill
            // Rendered widths at the 112.5% root: ~206px (5 columns), ~350px (2 columns / phone).
            sizes="(min-width: 1280px) 15vw, (min-width: 640px) 45vw, 100vw"
            className={clsx('object-cover', cover.position)}
          />
        </span>
      )}
      {product?.tagline && (
        <span className={clsx('text-ink-700', compact ? 'text-xs' : 'text-sm')}>{localize(product.tagline, locale).value}</span>
      )}
      {program.phases.length > 1 &&
        (compact ? (
          // Compact: the phases on exactly two lines (split after the first
          // half), at a size where each half fits the narrowest card. The block
          // takes the layout height of ONE line (h-4, like a tile's tagline), so
          // the centred title sits exactly where the other tiles' titles do; the
          // second line is drawn below it, in the free space above the action.
          // With a cover photo the card is laid out top to bottom, so the block
          // simply takes both lines.
          <span className={clsx('block text-[0.625rem] leading-4 text-ink-500', !cover && 'h-4')}>
            <span className="block">
              {phaseNames.slice(0, Math.ceil(phaseNames.length / 2)).join(' · ')} ·
            </span>
            <span className="block">{phaseNames.slice(Math.ceil(phaseNames.length / 2)).join(' · ')}</span>
          </span>
        ) : (
          <span className="text-sm text-ink-500">{phaseNames.join(' · ')}</span>
        ))}
    </>
  );
  return (
    <Link
      href={`/practices/programs/${program.slug}`}
      className={clsx(
        'group transition-shadow hover:shadow-soft',
        compact
          ? clsx(
              COMPACT_CARD_CLASS,
              'border-sand-200 bg-surface',
              // Taller than its neighbours: on the one-row desktop grid it spans
              // a second (implicit) row, so the first row keeps the other
              // cards' height instead of stretching them to this one.
              cover && 'xl:row-span-2',
            )
          : 'flex h-full flex-col gap-4 rounded-2xl border border-sand-200 bg-surface p-6',
      )}
      data-testid={`program-tile-${program.slug}`}
    >
      {header}
      {compact ? (
        // With a cover the body starts right below the top row, so the images
        // line up across a row; any spare height goes above the action.
        <div className={clsx('flex flex-1 flex-col items-center gap-2', cover ? 'self-stretch justify-start' : 'justify-center')}>
          {body}
        </div>
      ) : (
        body
      )}
      <div className={clsx('mt-auto flex flex-col gap-3', compact ? 'items-center' : 'pt-2')}>
        <span className="text-sm font-medium text-link motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
          {t('pricing.viewProgram')} →
        </span>
      </div>
    </Link>
  );
}
