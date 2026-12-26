import Image from 'next/image';
import Link from 'next/link';
import { clsx } from '@/lib/clsx';
import { localize } from '@/modules/kuko-way/types';
import type { ResetProgram } from '@/modules/programs/types';
import type { Locale } from '@/lib/i18n/locale';
import type { DictKey } from '@/lib/i18n/dictionaries';

// Card box of the Programs page's membership card (FutureProductCard):
// padding, centred content and a fixed minimum height. Colours and borders
// are added by the card.
export const COMPACT_CARD_CLASS =
  'flex h-full min-h-[14rem] flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-center';

// Cover images by program slug. One banner per language, picked by the active
// locale: the client-supplied Bulgarian banners (unchanged) and English
// versions of them, identical but for the lettering (all 1747×900).
// Give a replaced image a new file name: optimised copies are cached by URL.
//
// Each banner has its own crop:
// - `frame`: the narrowest shape it may be cropped to, so that enough of it
//   stays visible. In a taller image area the frame keeps the full width,
//   centred, and its top and bottom edges fade into `backdrop`.
// - `position`: which part the crop keeps.
// - `backdrop`: the banner's own colours along its top and bottom edges.
// - `footer`: the same bottom colour behind the link, so that the banner and
//   the link read as one surface.
type Cover = { src: Record<Locale, string>; frame: string; position: string; backdrop: string; footer: string };
const COVERS: Partial<Record<string, Cover>> = {
  // 1, 3 and 7 days: logo and name in the middle (30–70% of the width); at
  // least 72% of the width stays visible, with the leaves and waves around it.
  '1-day': {
    src: { bg: '/images/programs/reset-1-day.png', en: '/images/programs/reset-1-day-en.png' },
    frame: 'aspect-[7/5]',
    position: 'object-[50%_35%]',
    backdrop: 'from-[#f9e1c9] to-[#ecdcba]',
    footer: 'bg-[#ecdcba]',
  },
  '3-days': {
    src: { bg: '/images/programs/reset-3-days.png', en: '/images/programs/reset-3-days-en.png' },
    frame: 'aspect-[7/5]',
    position: 'object-[50%_35%]',
    backdrop: 'from-[#f8e0c8] to-[#e9d9b8]',
    footer: 'bg-[#e9d9b8]',
  },
  '7-days': {
    src: { bg: '/images/programs/reset-7-days.png', en: '/images/programs/reset-7-days-en.png' },
    frame: 'aspect-[7/5]',
    position: 'object-[50%_35%]',
    backdrop: 'from-[#f9e1c9] to-[#e9d8b9]',
    footer: 'bg-[#e9d8b9]',
  },
  // 28 days: a person on the left (11–45% of the width, 24–92% of the height)
  // and the name on the right (up to 89%); both always stay whole.
  '28-days': {
    src: { bg: '/images/programs/reset-28-days.png', en: '/images/programs/reset-28-days-en.png' },
    frame: 'aspect-[25/16]',
    position: 'object-[51%_79%]',
    backdrop: 'from-[#f7e1cd] to-[#e0c2a1]',
    footer: 'bg-[#e0c2a1]',
  },
};

// The edge fades. Bottom: always, into the footer's colour (short in wide
// cards, where the 28-day person's feet are close to the edge). Top: only
// where the cards are narrow enough to leave space above the banner.
const EDGE_FADE =
  '[mask-image:linear-gradient(to_bottom,black_97%,transparent)] max-[380px]:[mask-image:linear-gradient(to_bottom,transparent,black_10%,black_93%,transparent)] lg:[mask-image:linear-gradient(to_bottom,transparent,black_10%,black_93%,transparent)]';

// One Reset Program on the Programs page: its banner, which has the program
// name drawn in, and "View program" below it — nothing else. The title is the
// image's alt text, so it is never written twice. Same minimum height as the
// membership card (COMPACT_CARD_CLASS), so all five cards match; the banner
// takes all the height above the link. The card only ever links to the
// program overview — never to a checkout.
export function ProgramTile({
  program,
  locale,
  t,
}: {
  program: ResetProgram;
  locale: Locale;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
}) {
  const title = localize(program.title, locale).value;
  const cover = COVERS[program.slug];
  return (
    <Link
      href={`/practices/programs/${program.slug}`}
      className="group flex h-full min-h-[14rem] flex-col overflow-hidden rounded-2xl border border-sand-200 bg-surface text-center transition-shadow hover:shadow-soft"
      data-testid={`program-tile-${program.slug}`}
    >
      {cover ? (
        <span className={clsx('relative block min-h-0 flex-1 bg-gradient-to-b from-50% to-85%', cover.backdrop)}>
          <span className={clsx('absolute inset-x-0 top-1/2 max-h-full min-w-full -translate-y-1/2', cover.frame, EDGE_FADE)}>
            <Image
              src={cover.src[locale]}
              alt={title}
              fill
              // object-cover draws the banner up to 410px wide in narrow cards.
              sizes="(min-width: 1024px) 410px, (min-width: 640px) max(50vw, 410px), max(100vw, 410px)"
              className={clsx('object-cover', cover.position)}
            />
          </span>
        </span>
      ) : (
        // A program without a banner still needs its name.
        <span className="block px-3 pt-4 font-serif text-lg text-ink-900">{title}</span>
      )}{' '}
      {/* The banner colours are light in both themes, so the text on them is
          always dark. */}
      <span
        className={clsx(
          'block shrink-0 px-3 py-2 text-sm font-medium group-hover:underline',
          cover ? clsx('text-night', cover.footer) : 'text-link',
        )}
      >
        {t('pricing.viewProgram')}
      </span>
    </Link>
  );
}
