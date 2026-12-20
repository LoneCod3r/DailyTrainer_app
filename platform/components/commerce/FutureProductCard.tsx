import { Badge } from '@/components/ui';
import type { DictKey } from '@/lib/i18n/dictionaries';
import { COMPACT_CARD_CLASS } from '@/components/programs/ProgramTile';
import { ComingSoonButton } from './ComingSoonButton';

// An announced offering that isn't available yet (e.g. the monthly
// membership). Marked "Coming soon", with an inactive action — no link, no
// subscription, no checkout, and no price. Texts are passed in already
// translated, so no catalog data (prices, taglines) is involved.
export function FutureProductCard({
  id,
  kindLabel,
  title,
  note,
  stackedHeader = false,
  t,
}: {
  id: string;
  kindLabel: string;
  title: string;
  note?: string;
  // Label and badge on two centred lines instead of one (Bulgarian header).
  stackedHeader?: boolean;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
}) {
  const titleId = `future-title-${id}`;
  const noteId = `future-note-${id}`;
  return (
    // Shares the compact program tiles' box (COMPACT_CARD_CLASS: padding,
    // fixed minimum height, centred content) so all cards on the Programs
    // page match in size in every language. Same dashed border, fill and
    // texts as before.
    <article
      className={`${COMPACT_CARD_CLASS} border-dashed border-sand-300 bg-sand-50`}
      data-testid={`future-product-${id}`}
      aria-labelledby={titleId}
    >
      {/* Same three sections as a compact program tile, with the same heights,
          so the title lands where the tile titles do in every language:
          TOP — a slot exactly one badge row high (like the tile's day label +
          badge row). The real label + badge start at its top and, when they
          take two lines (Bulgarian, or a narrow card), continue into the free
          space above the centred content without moving it. */}
      <div className="relative flex w-full justify-center">
        <Badge aria-hidden="true" className="invisible">
          &nbsp;
        </Badge>
        <div
          className={`absolute inset-x-0 top-0 ${stackedHeader ? 'flex flex-col items-center gap-1.5' : 'flex flex-wrap items-center justify-center gap-1.5'}`}
        >
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">{kindLabel}</span>{' '}
          <Badge tone="neutral">{t('pricing.laterBadge')}</Badge>
        </div>
      </div>
      {/* CENTER — title + one supporting line (the note, or an empty line of
          the same height as a tile's tagline), centred in the remaining
          space exactly like the tile body. */}
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <h2 id={titleId} className="font-serif text-lg leading-snug text-ink-900">
          {title}
        </h2>
        {note ? (
          <p id={noteId} className="text-xs text-ink-700">
            {note}
          </p>
        ) : (
          <span aria-hidden="true" className="invisible text-xs">
            &nbsp;
          </span>
        )}
      </div>
      {/* BOTTOM — a slot one text-sm line high (like the tile's
          "View program →"); the button sits on its bottom edge. */}
      <div className="relative mt-auto flex w-full justify-center">
        <span aria-hidden="true" className="invisible text-sm font-medium">
          &nbsp;
        </span>
        <div className="absolute inset-x-0 bottom-0 flex justify-center">
          <ComingSoonButton label={t('pricing.comingSoon')} describedBy={note ? noteId : titleId} size="sm" />
        </div>
      </div>
    </article>
  );
}
