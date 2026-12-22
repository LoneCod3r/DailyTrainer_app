import Link from 'next/link';
import { Alert, Card } from '@/components/ui';
import { GUIDE_HANDBOOK_ANCHOR } from '@/modules/kuko-way/handbook';
import { localize, type GuideTopic, type PractitionerGuideSection } from '@/modules/kuko-way/types';
import type { Locale } from '@/lib/i18n/locale';
import type { DictKey } from '@/lib/i18n/dictionaries';

// The practitioner's guide "What to Expect on Your Journey Back to Yourself"
// (content/practitioner-guide.ts), shown on the Start Here "What to Expect"
// step above the handbook chapter. One <section> per page of the client's
// document, each its own anchor (#introduction … #discomfort), with an
// in-page navigation that also points to the chapter below (#handbook).
//
// Same reading column and body text as the handbook chapter
// (HandbookSectionArticle). The care recommendations are cards: one column
// on phones, two from `sm` up. The emergency note uses the warning Alert,
// like the practices' safety notes.
const BODY_TEXT = 'text-[16px] leading-[1.75] text-ink-700 sm:text-[17px]';
const EYEBROW = 'text-xs font-semibold uppercase tracking-wide text-link';
// Anchored sections clear the sticky top bar when scrolled to.
const ANCHORED = 'scroll-mt-24';

// A topic's text, with its linked phrase (if any) as a link to its page.
function TopicText({ topic, locale }: { topic: GuideTopic; locale: Locale }) {
  const text = localize(topic.text, locale).value;
  const phrase = topic.link ? localize(topic.link.text, locale).value : '';
  const at = phrase ? text.indexOf(phrase) : -1;
  if (!topic.link || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <Link href={topic.link.href} className="font-medium text-link underline decoration-1 underline-offset-2 hover:decoration-2">
        {phrase}
      </Link>
      {text.slice(at + phrase.length)}
    </>
  );
}

export function PractitionerGuide({
  sections,
  locale,
  t,
}: {
  sections: PractitionerGuideSection[];
  locale: Locale;
  t: (key: DictKey) => string;
}) {
  const text = (value: Parameters<typeof localize>[0]) => localize(value, locale).value;

  return (
    <div className="flex flex-col gap-10 sm:gap-12" data-testid="practitioner-guide">
      <nav aria-label={t('startHere.guideNavLabel')}>
        <ul className="grid auto-rows-fr grid-cols-2 gap-2">
          {[
            ...sections.map((section) => ({ href: `#${section.id}`, label: text(section.navLabel) })),
            { href: `#${GUIDE_HANDBOOK_ANCHOR}`, label: t('startHere.guideHandbookTitle') },
          ].map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="flex h-full items-center justify-center text-balance rounded-full border border-sand-200 bg-surface px-3 py-1.5 text-center text-sm font-medium text-link max-[359px]:text-xs motion-safe:transition-colors hover:border-link/40 hover:bg-brand-tint focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {sections.map((section, i) => (
        <section
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-title`}
          data-testid="guide-section"
          className={`flex flex-col gap-5 ${ANCHORED} ${i > 0 ? 'border-t border-sand-200 pt-10 sm:pt-12' : ''}`}
        >
          <header className="flex flex-col gap-2">
            <p className={EYEBROW}>{text(section.eyebrow)}</p>
            <h2 id={`${section.id}-title`} className="text-balance font-serif text-2xl leading-snug text-ink-900 sm:text-3xl">
              {text(section.title)}
            </h2>
          </header>

          {section.paragraphs?.map((paragraph, j) => (
            <p key={j} className={BODY_TEXT}>
              {text(paragraph)}
            </p>
          ))}

          {section.topics?.map((topic, j) => (
            <div key={j} className="flex flex-col gap-1.5">
              <h3 className="text-lg font-semibold leading-snug text-ink-900">{text(topic.title)}</h3>
              <p className={BODY_TEXT}>
                <TopicText topic={topic} locale={locale} />
              </p>
            </div>
          ))}

          {section.cards && (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="guide-cards">
              {section.cards.map((card, j) => (
                <li key={j} className="flex">
                  <Card className="flex w-full flex-col gap-1.5 p-4 shadow-none sm:p-5">
                    <h3 className="text-base font-semibold text-ink-900">{text(card.title)}</h3>
                    <p className="text-[15px] leading-relaxed text-ink-700">
                      <TopicText topic={card} locale={locale} />
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          )}

          {section.highlight && (
            <p data-testid="guide-highlight" className="rounded-2xl bg-brand-tint px-5 py-4 text-[16px] font-semibold leading-relaxed text-ink-900">
              {text(section.highlight)}
            </p>
          )}

          {section.warning && (
            <Alert tone="warning" title={text(section.warning.title)} data-testid="guide-emergency" className="text-[15px]">
              {text(section.warning.text)}
            </Alert>
          )}
        </section>
      ))}
    </div>
  );
}
