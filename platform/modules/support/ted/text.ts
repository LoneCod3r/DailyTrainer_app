// Ted's text handling: normalising, splitting into search terms, everyday
// synonyms (BG and EN) and the question's language. Pure functions with no
// content imports, shared by the knowledge base, the search and the tests.
// Everything runs in the browser; nothing is sent anywhere.
import type { Locale } from '@/lib/i18n/locale';

export type Lang = Locale;
export type Text = Record<Lang, string>;

// Lowercase letters and digits separated by single spaces, padded with a
// space at each end, so phrases can be matched between spaces (`\b` doesn't
// see Cyrillic word edges). Punctuation, quotes and dashes become spaces.
export function normalize(text: string): string {
  return ` ${text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
}

// The question's language: Cyrillic or Latin letters, whichever dominate,
// leaving out the brand name (written in Latin letters in Bulgarian too).
// No letters, or a tie: the fallback (the site language).
export function detectLanguage(text: string, fallback: Lang): Lang {
  const letters = text.replace(/kuko\s*way|kuko/gi, '');
  const cyrillic = (letters.match(/\p{Script=Cyrillic}/gu) ?? []).length;
  const latin = (letters.match(/\p{Script=Latin}/gu) ?? []).length;
  if (cyrillic > latin) return 'bg';
  if (latin > cyrillic) return 'en';
  return fallback;
}

// Question words, filler, pronouns and the brand name, in both languages.
// Removed before stemming, so they never count as a match.
export const STOPWORDS = new Set(
  (
    'what whats is are was were be been being the a an of to in on at for and or but how do does did doing done can could would should will shall ' +
    'i im me my mine myself you your yours it its this that these those there here about tell explain please with from by into onto as ' +
    'which who whom whose where when why any some all more most much many very just also than then so if not no yes ok okay ' +
    'find show see want wanted need needs know get got give use using like one ones our ours we us kuko way have has had having ' +
    'am let lets say said thing things something anything really actually maybe perhaps still even ever only own same other ' +
    'should shouldnt dont doesnt cant cannot isnt arent wasnt there their them they he she him her his hers ' +
    'какво какъв каква какви е и на за в във с със от по да се ли как къде кой коя кое кои кога защо ' +
    'това тази този тези там тук ми ти си ме те го я ни ви са съм сме сте бъде бъдат бил била било били ' +
    'мога можеш може можем можете могат искам искаш иска трябва има няма който която което които че но или а при през до ' +
    'без под над между нещо много повече малко един една едно някой някоя някакъв някаква кажи разкажи обясни ' +
    'моля покажи виж намеря намериш намерите търся търсиш представлява представляват означава значи ' +
    'наш наша наше наши нашите нашата нашият ваш ваша ваше ваши вашите вашата вашият куко уей ' +
    'аз той тя то те ние вие нея него тях му й им още също вече само дали ами нали тогава сега точно ' +
    'съм бях беше бяха ще би бих бихме бихте някак всичко всички всеки всяка всяко такъв такава такова време during ' +
    // Words that name a source rather than a topic ("What does the handbook
    // say about breathing?" is about breathing).
    'правя правиш прави правим правите правят направя направиш направим направите ' +
    'normal нормално good useful служи служат ' +
    'handbook guide chapter section says казва казват наръчник наръчникът наръчника ръководство ръководството'
  ).split(' '),
);

// Everyday wordings for words the content spells differently, applied to the
// normalized question before its terms are taken (BG and EN). Each maps to a
// word the published content itself uses, never to a new claim: "queasy" →
// "nausea" because the guide says "nausea"; nothing is added that the
// content doesn't say.
export const SYNONYMS: [RegExp, string][] = [
  // dizziness
  [/ (?:завие|вие|завива|завъртя) (?:ми )?(?:се )?свят | световъртеж\S* | замаян\S* | замая\S* /gu, ' замайване '],
  [/ light ?headed | dizziness | lightheadedness /gu, ' dizzy '],
  [/ (?:всичко |стаята )?(?:се )?върти(?: се)?(?: ми)? | върти ми се /gu, ' замайване '],
  // nausea
  [/ (?:гади|гадене|гадеше|гадило|повдига|повдигна|повдигане)(?: ми| се| ми се)* | (?:повръщ|повърн)\S* /gu, ' гадене '],
  [/ nauseous | nauseated | queasy | (?:feel|feeling|felt|get|getting) sick | sick to my stomach | (?:want|wanted|need) to (?:vomit|throw up) | vomit\S* | throw(?:ing)? up /gu, ' nausea '],
  // sweating
  [/ (?:потя|потим|потене|потна|потен|изпотя\S*|изпотих|изпотявам) /gu, ' изпотяване '],
  [/ sweat | sweaty | sweats | perspir\S* /gu, ' sweating '],
  // pain
  [/ (?:боли|болят|боля|заболя|заболява|болеж\S*) /gu, ' болка '],
  [/ hurts? | hurting | painful | aches? | aching | sore /gu, ' pain '],
  // numbness
  [/ (?:изтръп|мравуч)\S* /gu, ' изтръпване '],
  [/ numb | tingl\S* | pins and needles /gu, ' numbness '],
  // fainting
  [/ (?:припадн|припада|загубя съзнание)\S* /gu, ' припадък '],
  [/ pass out | passed out | passing out | faint\S* /gu, ' fainting '],
  // body areas the content names in its own words
  [/ шия\S* | вратът | врата /gu, ' врат '],
  [/ рамо | рамото | раменете | раменна /gu, ' рамене '],
  [/ кръст | кръста | кръстът | гърба | гърбът /gu, ' гръб '],
  [/ lower back | spine /gu, ' back '],
  [/ корема | коремът | коремна\S* /gu, ' корем '],
  [/ челюстта | челюстите | стискам зъби | скърцам със зъби /gu, ' челюст '],
  [/ clench(?:ing)? (?:my )?teeth | grind(?:ing)? (?:my )?teeth /gu, ' jaw '],
  // tightness and stiffness (the content says "tension", "stiffness")
  [/ tight\S* | stiff\S* | knotted /gu, ' tension stiffness '],
  [/ (?:схванат|схванах|схваща|стегнат|стегна|скован)\S* /gu, ' напрежение скованост '],
  // a spinning head is dizziness
  [/ (?:my )?head (?:is )?spinning | room (?:is )?spinning | spinning /gu, ' dizzy '],
  // walking ("ходи" / "ходене" / "разходка")
  [/ (?:ходя|ходи|ходим|ходите|ходят|ходенето|разхождам|разходя) /gu, ' ходене разходка '],
  [/ walk | walks /gu, ' walking walk '],
  // drinking (the guide's Hydration card: "Drink water…" / "Приемай вода…")
  [/ drink\S* | water /gu, ' drink water '],
  [/ (?:пия|пиеш|пие|пиене|пийте|вода|водата) /gu, ' вода '],
  // a short routine: the handbook calls its 15-minute sequence a "reset"
  [/ routine | sequence /gu, ' reset '],
  [/ рутина | рутината /gu, ' рестарт '],
  // feeling nothing: the guide — "The experience is individual…", "The goal
  // is not to achieve a particular sensation…"
  [/ (?:don t|do not|can t|cannot|didn t) (?:really )?feel (?:anything|much|a thing)(?: special| in particular)?| feel nothing /gu, ' particular sensation recognize '],
  [/ не (?:усещам|чувствам|усетих|почувствах) нищо(?: особено)? /gu, ' конкретно усещане разпознаваш '],
  // sitting and seated practice
  [/ sitting | on a chair | in a chair | from a chair | sit down | while sitting /gu, ' seated '],
  [/ на стол | от стол | седнал\S* | седейки | седя | седим | седне /gu, ' седнали '],
  // tiredness, stress, emotions
  [/ tired | exhausted | worn out /gu, ' tiredness fatigue '],
  [/ (?:уморен|уморена|изморен|изморена|изтощен|изтощена|уморявам) /gu, ' умора '],
  [/ stressed | stressful | anxious | nervous | tense /gu, ' stress tension '],
  [/ (?:стресиран|стресирана|напрегнат|напрегната|изнервен|изнервена) /gu, ' стрес напрежение '],
  [/ cry | crying | cried /gu, ' tears '],
  [/ (?:плача|плаках|разплаках|разплаках се|плачех|разплаква) /gu, ' сълзи '],
  [/ emotional | emotion /gu, ' emotions '],
  // breath-holding
  [/ hold(?:ing)? (?:my |your |the )?breath /gu, ' holding breath '],
  [/ (?:задържам|задържа|задържане на|задържането на) (?:дъха|въздуха|дишането) | спирам да дишам /gu, ' задържане въздуха '],
  // discomfort (the guide says "experience discomfort")
  [/ (?:feel|feeling|have|get|getting|felt) discomfort | uncomfortable /gu, ' experience discomfort '],
  [/ (?:неудобно|неприятно)(?: ми)? /gu, ' дискомфорт '],
  // beginners
  [/ newbie | novice | first time | never done | never tried | new to this | new to kuko | complete beginner /gu, ' beginner '],
  [/ (?:напълно )?начинаещ\S* | за първи път | никога не съм | нов съм | нова съм /gu, ' начинаещи '],
];

// Stems: a word's first letters, so inflections meet ("фасция"/"фасцията",
// "maneuver"/"maneuvers", "breath"/"breathing"). Two lengths: a precise stem
// (5) and a loose one (4) that the search counts at a lower weight and uses
// for exact-title matches.
export function applySynonyms(text: string): string {
  let out = normalize(text);
  for (const [pattern, replacement] of SYNONYMS) out = out.replace(pattern, replacement);
  return out;
}

export type Term = { word: string; stem: string; loose: string };

export function termsOf(text: string, { synonyms = true }: { synonyms?: boolean } = {}): Term[] {
  const normalized = synonyms ? applySynonyms(text) : normalize(text);
  return normalized
    .split(' ')
    .filter((w) => (w.length >= 3 || /^\d{2,}$/.test(w)) && !STOPWORDS.has(w))
    .map((w) => ({ word: w, stem: w.slice(0, 5), loose: w.slice(0, 4) }));
}

// Whether the normalized text contains any of the phrases (word starts).
export function hasAny(text: string, phrases: string[]): boolean {
  const n = applySynonyms(text);
  return phrases.some((p) => n.includes(` ${p}`));
}

// Whole sentences from the start of a text, up to about `max` characters,
// so a quote stays short and is still the source's own words.
export function excerpt(text: string, max = 420): string {
  const sentences = text.match(/[^.!?…]+[.!?…]+[»“”"’)]*\s*|[^.!?…]+$/g) ?? [text];
  let out = '';
  for (const s of sentences) {
    if (out && (out + s).length > max) break;
    out += s;
  }
  return out.trim();
}

export function sentences(text: string): string[] {
  const pieces = text.match(/[^.!?…]+[.!?…]+[»“”"’)]*\s*|[^.!?…]+$/g) ?? [text];
  // A sentence never starts in lower case: a piece that does continues the one
  // before it, after an abbreviation ("т.нар. етапно дишане") — joined exactly
  // as written.
  const out: string[] = [];
  for (const p of pieces) {
    if (out.length && /^\s*[a-zа-я]/.test(p)) out[out.length - 1] += p;
    else out.push(p);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}
