// What a question asks for, deterministically: cue phrases in both languages
// (matched at word starts on the normalized, synonym-applied text), the
// symptoms it names, and whether it is a follow-up to the previous turn.
import { applySynonyms } from './text';

export type Intent = 'howto' | 'benefits' | 'safety' | 'recommend' | 'list' | 'compare' | 'more' | 'general';

const has = (n: string, phrases: string[]) => phrases.some((p) => n.includes(` ${p}`));

const HOWTO = [
  'how do i do', 'how to do', 'how do you do', 'how do i perform', 'how to perform', 'how is it done', 'how is it performed',
  'how do i practise', 'how do i practice', 'how should i do', 'what are the steps', 'the steps', 'steps', 'instruction',
  'step by step', 'walk me through', 'how does it go', 'how do i start it',
  'как се прави', 'как да направя', 'как да изпълня', 'как се изпълнява', 'как се изпълн', 'как да я направя', 'как да го направя',
  'как да правя', 'как протича', 'стъпки', 'стъпкит', 'инструкци', 'как се практикува', 'как да практикувам',
  'how many times', 'repeat', 'колко пъти', 'повторя', 'повтарям',
];
const BENEFITS = [
  'benefit', 'what is it good for', 'good for', 'what does it help', 'what does it do', 'helps with', 'help with', 'why do', 'why should',
  'what will it give', 'effect',
  'полз', 'за какво е', 'за какво помага', 'помага', 'полезн', 'какво дава', 'какво прави', 'ефект', 'с какво помага',
];
const SAFETY = [
  'safe', 'risk', 'danger', 'careful', 'contraindic', 'precaution', 'who should not', 'should i avoid', 'warning',
  'безопас', 'опасн', 'риск', 'внимава', 'противопоказ', 'предупрежд', 'кой не трябва',
];
const RECOMMEND = [
  'which practice', 'what practice', 'which maneuver', 'what maneuver', 'which exercise', 'what exercise', 'recommend', 'best for',
  'something for', 'anything for', 'practice for', 'practices for', 'maneuver for', 'exercise for', 'for my', 'is there a practice',
  'is there something', 'what can i do for', 'what helps', 'what can help', 'i have tension', 'tension in my',
  'коя практика', 'каква практика', 'коя маневра', 'кое упражнение', 'какво упражнение', 'препоръч', 'какво да направя за', 'нещо за',
  'практика за', 'практики за', 'маневра за', 'упражнение за', 'има ли практика', 'има ли нещо', 'какво помага', 'имам напрежение',
  'напрежение в', 'кои практики помагат', 'кои практики са за',
];
const LIST = [
  'list', 'all practices', 'all the practices', 'what practices are there', 'which practices are there', 'what practices do you have',
  'what practices does', 'how many practices', 'what videos', 'which videos', 'all videos', 'all the videos', 'what are the practices called',
  'what maneuvers are there', 'which maneuvers are there',
  'кои практики има', 'какви практики има', 'всички практики', 'списък', 'колко практики', 'какви видеа', 'кои видеа', 'всички видеа',
  'какви маневри има', 'кои маневри има', 'кои са практиките', 'какви са практиките',
];
const COMPARE = ['difference', 'differ', 'versus', 'vs ', 'compare', 'compared', 'разлик', 'различ', 'сравн'];
const MORE = [
  'tell me more', 'more about', 'more details', 'more info', 'go on', 'continue', 'anything else', 'what else', 'and more', 'more please',
  'кажи още', 'разкажи още', 'още нещо', 'още информация', 'повече информация', 'продължи', 'какво друго', 'още ', 'повече ',
];

// A body area named together with tension or stiffness ("my shoulders feel
// tight", „схванат врат“) asks which practice addresses it.
const BODY_AREAS = [
  'neck', 'shoulder', 'back', 'spine', 'jaw', 'head', 'face', 'hip', 'pelvis', 'leg', 'feet', 'foot', 'knee', 'chest', 'torso', 'arm', 'wrist',
  'врат', 'рамен', 'гръб', 'гръбна', 'челюст', 'глава', 'лице', 'таз', 'бедр', 'крак', 'стъпал', 'коляно', 'гърд', 'торс', 'ръц', 'ръка', 'китк',
];
const TENSION = ['tension', 'stiffness', 'напрежение', 'скованост'];

export function detectIntent(question: string): Intent {
  const n = applySynonyms(question);
  if (has(n, BODY_AREAS) && has(n, TENSION) && !has(n, COMPARE) && !has(n, HOWTO)) return 'recommend';
  if (has(n, COMPARE)) return 'compare';
  if (has(n, LIST)) return 'list';
  if (has(n, HOWTO)) return 'howto';
  if (has(n, RECOMMEND)) return 'recommend';
  if (has(n, SAFETY)) return 'safety';
  if (has(n, BENEFITS)) return 'benefits';
  if (has(n, MORE) && n.trim().split(' ').length <= 6) return 'more';
  return 'general';
}

// ---------------------------------------------------------------------------
// Symptoms and conditions the practitioner's guide and the handbook address.
// Each concept lists the words that name it after synonyms (synonyms map
// everyday wordings onto these). `severe` ones lead with the emergency note.

export type Concept =
  | 'pain'
  | 'nausea'
  | 'dizzy'
  | 'sweating'
  | 'numbness'
  | 'severe'
  | 'emotions'
  | 'tiredness'
  | 'discomfort'
  | 'breathHold'
  | 'seated';

const CONCEPTS: Record<Concept, string[]> = {
  severe: [
    'chest pain', 'pain in my chest', 'pain in the chest', 'difficulty breathing', 'trouble breathing', 'can t breathe', 'cannot breathe',
    'short of breath', 'shortness of breath', 'fainting', 'припадък', 'болка в гърд', 'гърдите ме', 'гърдите', 'затруднено дишане',
    'не мога да дишам', 'задъхвам', 'задух', 'neurolog', 'невролог', 'stroke', 'инсулт', 'paralys', 'парализ',
  ],
  pain: ['pain', 'болка', 'pinch', 'прищипв', 'tearing', 'разкъсв'],
  nausea: ['nausea', 'гадене'],
  dizzy: ['dizzy', 'замайване', 'unstable', 'нестабил'],
  sweating: ['sweating', 'изпотяване'],
  numbness: ['numbness', 'изтръпване'],
  emotions: ['emotions', 'tears', 'сълзи', 'емоци', 'trauma', 'травма', 'sad', 'тъга', 'тъжн', 'memories', 'спомен', 'irritat', 'раздразн'],
  tiredness: ['tiredness', 'fatigue', 'умора', 'sleepy', 'сънлив'],
  discomfort: ['experience discomfort', 'discomfort', 'дискомфорт'],
  breathHold: ['holding breath', 'задържане въздуха', 'breath hold'],
  seated: ['seated', 'седнали', 'wheelchair', 'инвалидн', 'limited mobility', 'ограничена подвижност', 'can t stand', 'не мога да стоя'],
};

// "Seated" is about practising seated only with practice wording ("can I",
// "practise", „мога ли“) or a wheelchair; "sitting at a desk all day" is not.
const PRACTISING = ['can i', 'could i', 'is it possible', 'practice', 'practise', 'maneuver', 'exercise', 'do it', 'do them', 'мога ли', 'може ли', 'практик', 'маневр', 'упражн', 'да правя', 'да ги правя'];
const SEATED_ALONE = ['wheelchair', 'инвалидн', 'limited mobility', 'ограничена подвижност'];

export function detectConcepts(question: string): Concept[] {
  const n = applySynonyms(question);
  const found = (Object.keys(CONCEPTS) as Concept[]).filter((c) => has(n, CONCEPTS[c]) && (c !== 'seated' || has(n, PRACTISING) || has(n, SEATED_ALONE)));
  // "Chest pain" is the severe concept, not ordinary pain.
  return found.includes('severe') ? found.filter((c) => c !== 'pain' || !has(n, ['chest', 'гърд'])) : found;
}

// "What should I do?" / "Какво да правя?": the visitor wants the care steps.
export const asksWhatToDo = (question: string) =>
  has(applySynonyms(question), [
    'what should i do', 'what do i do', 'what to do', 'what can i do', 'should i stop', 'is it normal', 'normal to', 'is this normal',
    'какво да правя', 'какво да направя', 'какво трябва да направя', 'да спра ли', 'трябва ли да спра', 'нормално ли', 'нормално е ли',
  ]);

// ---------------------------------------------------------------------------
// Follow-ups

const PRONOUNS = [
  'it', 'this', 'that', 'them', 'these', 'those', 'its', 'this one', 'that one',
  'това', 'тази', 'този', 'тези', 'нея', 'него', 'тях', 'я ', 'го ', 'той', 'тя',
];
// "The practice" points back only when the question names nothing else.
const WEAK_REFERENCES = ['the practice', 'the maneuver', 'the exercise', 'практиката', 'маневрата', 'упражнението'];
const CONTINUATION = ['and ', 'what about', 'how about', 'also', 'а ', 'ами ', 'и как', 'и колко', 'и какво', 'и кога', 'и ако'];
// Questions that only make sense about something already named ("Which parts
// does it include?", „Колко пъти да го повторя?“).
const ABOUT_IT = [
  'which parts', 'what parts', 'parts', 'include', 'includes', 'repeat', 'how many times', 'how often', 'how long',
  'кои части', 'какви части', 'части', 'включва', 'включват', 'повторя', 'повтарям', 'колко пъти', 'колко често', 'колко време',
];

// A follow-up leans on the previous turn: it points back ("it", „нея“), or
// it is short and starts like a continuation ("And the benefits?",
// „А стъпките?“), or it only asks for more.
export function isFollowUp(question: string, specificTerms: number): boolean {
  const n = applySynonyms(question);
  if (has(n, PRONOUNS)) return true;
  if (has(n, WEAK_REFERENCES) && specificTerms <= 1) return true;
  if (has(n, ABOUT_IT) && specificTerms <= 3) return true;
  if (has(n, CONTINUATION) && specificTerms <= 3) return true;
  return specificTerms <= 1 && detectIntent(question) !== 'general';
}

// "In English, please" / „На български“: the same answer in that language.
export function requestedLanguage(question: string): 'bg' | 'en' | null {
  const n = applySynonyms(question);
  const words = n.trim().split(' ').length;
  if (words > 6) return null;
  if (has(n, ['in english', 'на английски', 'english please', 'answer in english'])) return 'en';
  if (has(n, ['in bulgarian', 'на български', 'bulgarian please', 'на бг'])) return 'bg';
  return null;
}

// ---------------------------------------------------------------------------
// What to expect

// "What might I experience during my first practices?", "What physical
// sensations might I notice?", „А психически какво мога да преживея?“: the
// question asks what may be felt or experienced (not what to do about a
// symptom, which the symptoms above answer), either about practising or about
// one side of it — the body, the thoughts, the emotions. A bare side ("What
// about mentally?", „А физически?“) only as a short follow-up.
export type ExpectQuestion = 'general' | 'physical' | 'mental' | 'emotional';

// "Expect" says it on its own; "feel", "notice", „усетя“ only about practising
// or one of the three sides.
const EXPECT_STRONG = ['expect', 'очаква', 'what will i feel', 'what might i feel', 'what may i feel', 'какво ще усетя', 'какво може да усетя', 'какво мога да усетя'];
const EXPERIENCE = [
  'experienc', 'feel', 'notice', 'sensation', 'sense',
  'усетя', 'усетиш', 'усети', 'усещ', 'почувств', 'преживе', 'преживя', 'изпитам', 'изпитвам', 'изпитваш', 'забележ', 'появ',
];
// "Change" and "happen" only about the thoughts or the emotions ("What may
// change in my thoughts?"): "Will my body change?" asks about something else.
const CHANGE = ['change', 'happen', 'промен', 'случ'];
const PRACTISING_TIME = ['practice', 'practise', 'practising', 'practicing', 'maneuver', 'session', 'first', 'during', 'while', 'практик', 'маневр', 'първ', 'по време', 'докато'];
const SIDES: Record<Exclude<ExpectQuestion, 'general'>, string[]> = {
  physical: ['physical', 'bodily', 'body', 'физическ', 'тялото', 'тяло ', 'телесн'],
  mental: ['mental', 'mind', 'thought', 'thinking', 'психическ', 'психика', 'мисл', 'умствен'],
  emotional: ['emotional', 'emotionally', 'емоционалн'],
};

export function expectQuestion(question: string, specificTerms: number): ExpectQuestion | null {
  const n = applySynonyms(question);
  const sides = (Object.keys(SIDES) as (keyof typeof SIDES)[]).filter((s) => has(n, SIDES[s]));
  // One side, or all of them.
  const side: ExpectQuestion | null = sides.length === 1 ? sides[0] : sides.length > 1 ? 'general' : null;
  const experience = has(n, EXPERIENCE) || ((side === 'mental' || side === 'emotional') && has(n, CHANGE));
  if (has(n, EXPECT_STRONG) || (experience && (side || has(n, PRACTISING_TIME)))) return side ?? 'general';
  // "What about mentally?" / „А физически?“: the side alone, continuing.
  if (side && side !== 'general' && specificTerms <= 1 && has(n, CONTINUATION)) return side;
  return null;
}
