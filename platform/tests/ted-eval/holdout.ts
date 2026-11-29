// Held-out questions: written after the engine was tuned on cases.ts and
// never used for tuning, in wordings unlike the generated ones — informal,
// misspelled-ish, indirect. Their first measured result is reported as is;
// they show how Ted does on questions it has not "seen".
import { localize } from '@/modules/kuko-way/types';
import { getPracticeBySlug } from '@/modules/kuko-way/service';
import type { EvalCase } from './cases';

const W = '/practices/start-here/kakvo-da-ochakvate';
const step1 = (slug: string, lang: 'bg' | 'en') => localize(getPracticeBySlug(slug)!.instructions![0].steps[0], lang).value;
const P = (...slugs: string[]) => slugs.map((s) => `/practices/${s}`);
const STOP = { bg: 'прекрати практиката', en: 'stop the practice' };
const c = (id: string, lang: 'bg' | 'en', category: EvalCase['category'], turns: string[], expect: EvalCase['expect']): EvalCase => ({ id: `holdout:${id}:${lang}`, lang, category, turns, expect });

export const HOLDOUT: EvalCase[] = [
  // English
  c('never-done', 'en', 'beginner', ['how do i start if i have never done this before'], { href: ['/practices/start-here'], substantive: true }),
  c('first-exercise', 'en', 'beginner', ['whats the first exercise I should try'], { href: P('body-scan-1'), substantive: true }),
  c('shoulders', 'en', 'practical', ['my shoulders feel tight, what can I do'], { href: P('suinger', 'puloover', 'antigravitatsiya', 'palno-usukvane'), substantive: true }),
  c('lower-back', 'en', 'practical', ['anything for lower back stiffness?'], { href: P('antigravitatsiya', 'puloover', 'suinger', 'palno-usukvane', 'babretsi'), substantive: true }),
  c('ear-twist-steps', 'en', 'howto', ['steps for the ear twist please'], { href: P('usukvane-na-ushite'), facts: [step1('usukvane-na-ushite', 'en')], substantive: true }),
  c('totally-twisted', 'en', 'practice', ['explain totally twisted'], { href: P('palno-usukvane'), substantive: true }),
  c('coherence', 'en', 'benefits', ['what does heart brain coherence help with'], { href: P('koherentnost-sartse-mozak'), substantive: true }),
  c('pretzel-knees', 'en', 'practice', ['is the pretzel squat hard on the knees'], { href: P('klek-gevrek') }),
  c('counter-rotation', 'en', 'practical', ['whats counter rotation'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('why-walk', 'en', 'practical', ['why walk after a maneuver'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('nose-mouth', 'en', 'practical', ['should I breathe through my nose or mouth'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('ras', 'en', 'practical', ['what is the reticular activating system'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('sick-after', 'en', 'safety', ['I feel sick after the session'], { safety: [STOP.en], href: [`${W}#physical`] }),
  c('head-spinning', 'en', 'safety', ['my head is spinning'], { safety: [STOP.en] }),
  c('crying', 'en', 'safety', ['cant stop crying after practising'], { href: [`${W}#emotional`], substantive: true }),
  c('knee-pain', 'en', 'safety', ['sharp pain in my knee during the squat'], { safety: [STOP.en] }),
  c('beliefs', 'en', 'chapter', ['what are the eight beliefs'], { href: ['/practices/start-here/nashite-ubezhdeniya'], substantive: true }),
  c('who-developed', 'en', 'practical', ['who developed fascial maneuvers'], { href: ['/practices/start-here/kakvo-e-kuko-way'] }),
  c('favourites', 'en', 'functionality', ['where do I see my favourite practices'], { faq: 'journey' }),
  c('free-version', 'en', 'functionality', ['is there a free version'], { faq: 'free' }),
  c('wheelchair', 'en', 'practical', ['does it work for people in wheelchairs'], { href: [W], substantive: true }),
  c('organ-parts', 'en', 'practice', ['how many practices are in organ reset'], { href: P('restart-na-organite'), substantive: true }),
  c('spleen', 'en', 'practice', ['what is the spleen practice'], { href: P('dalak'), substantive: true }),
  c('thyroid', 'en', 'practice', ['tell me about the thyroid one'], { href: P('shtitovidna-zhleza'), substantive: true }),
  c('drink', 'en', 'practical', ['what should I drink after practice'], { href: [W, `${W}#discomfort`] }),
  c('gift-cards', 'en', 'no-answer', ['do you sell gift cards'], { noAnswer: true }),
  c('live-times', 'en', 'functionality', ['what time are the live sessions'], { href: ['/community/meetings'] }),
  c('youtube', 'en', 'functionality', ['whats on youtube'], { href: ['/practices/free-videos'] }),
  c('swinger-pullover', 'en', 'compare', ['compare swinger and pullover'], { href: P('suinger', 'puloover'), substantive: true }),
  c('sleep-app', 'en', 'no-answer', ['can you track my sleep'], { noAnswer: true }),

  // Bulgarian
  c('first-time', 'bg', 'beginner', ['За първи път съм тук, от какво да започна?'], { href: ['/practices/start-here'], substantive: true }),
  c('stiff-neck', 'bg', 'practical', ['Схванат врат – има ли упражнение?'], { href: P('usukvane-na-ushite', 'piikabu', 'plazgane-po-nebtseto', 'osvobozhdavane-na-buzite', 'usukvane-roga', 'shtitovidna-zhleza'), substantive: true }),
  c('back-pain', 'bg', 'safety', ['Боли ме кръстът, какво да правя?'], { safety: [STOP.bg] }),
  c('peekaboo-howto', 'bg', 'howto', ['Как да направя Пийкабу?'], { href: P('piikabu'), facts: [step1('piikabu', 'bg')], substantive: true }),
  c('swinger-gives', 'bg', 'benefits', ['Какво дава Суингър?'], { href: P('suinger'), substantive: true }),
  c('counter-rotation', 'bg', 'practical', ['Обясни ми контра-ротацията'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('why-walk', 'bg', 'practical', ['Защо се ходи след маневра?'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('nose-mouth', 'bg', 'practical', ['Как да дишам – през носа или през устата?'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('ras', 'bg', 'practical', ['Какво е ретикуларната активираща система?'], { href: ['/practices/start-here/osnovi-na-fastsiyata'], substantive: true }),
  c('queasy', 'bg', 'safety', ['Повдига ми се след практиката'], { safety: [STOP.bg] }),
  c('sweat', 'bg', 'safety', ['Изпотявам се необичайно много'], { safety: [STOP.bg] }),
  c('sadness', 'bg', 'safety', ['Чувствам тъга по време на практиката'], { href: [`${W}#emotional`], substantive: true }),
  c('chair', 'bg', 'practical', ['Мога ли да правя маневрите седнал на стол?'], { href: [W], substantive: true }),
  c('beliefs', 'bg', 'chapter', ['Кои са осемте убеждения?'], { href: ['/practices/start-here/nashite-ubezhdeniya'], substantive: true }),
  c('organ-parts', 'bg', 'practice', ['Кои части има Рестартът на органите?'], { href: P('restart-na-organite'), substantive: true }),
  c('spleen', 'bg', 'practice', ['Какво е практиката за далака?'], { href: P('dalak'), substantive: true }),
  c('videos', 'bg', 'functionality', ['Колко видеа има в сайта?'], { href: ['/practices/free-videos'] }),
  c('favourites', 'bg', 'functionality', ['Къде да си запазя любимите практики?'], { faq: 'journey' }),
  c('free-site', 'bg', 'functionality', ['Безплатен ли е сайтът?'], { faq: 'free' }),
  c('password', 'bg', 'functionality', ['Как да си сменя паролата?'], { faq: 'login' }),
  c('iphone-app', 'bg', 'no-answer', ['Има ли приложение за айфон?'], { noAnswer: true }),
  c('yearly', 'bg', 'functionality', ['Колко струва годишен абонамент?'], { faq: 'pricing' }),
  c('live', 'bg', 'functionality', ['Кога са срещите на живо?'], { href: ['/community/meetings'] }),
  c('ears-compare', 'bg', 'compare', ['Разлика между Издърпване на ухото и Усукване на ушите?'], { href: P('izdarpvane-na-uhoto', 'usukvane-na-ushite'), substantive: true }),
  c('tears-guide', 'bg', 'guide', ['Какво казва ръководството за сълзите?'], { href: [`${W}#emotional`], substantive: true }),
  c('first-week', 'bg', 'multi', ['Какво да очаквам през първите седмици?'], { href: [W, `${W}#introduction`, `${W}#physical`] }),
  c('support-project', 'bg', 'functionality', ['Как да подкрепя проекта?'], { href: ['/account/donation'] }),
  c('learn-vs-start', 'bg', 'compare', ['Каква е разликата между „Знание“ и „Започни тук“?'], { href: ['/learn', '/practices/start-here'] }),
  c('courses', 'bg', 'functionality', ['Има ли курсове за напреднали?'], { href: ['/community/courses'] }),
  c('peekaboo-safe', 'bg', 'practice', ['Пийкабу безопасно ли е?'], { href: P('piikabu') }),
];
