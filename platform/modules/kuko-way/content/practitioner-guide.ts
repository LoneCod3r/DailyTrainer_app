import type { PractitionerGuideSection } from '../types';

// The practitioner's guide "Какво да очакваш по пътя към себе си" — the
// client's approved document (Expectations/KUKO_WAY_какво да очаквате.pdf,
// 5 pages), shown on the Start Here "What to Expect" step
// (/practices/start-here/kakvo-da-ochakvate) above the handbook chapter.
//   • bg — the PDF's text word for word (the PDF is the authoritative
//     original). Only its print layout is left out: the running header
//     „ФАСЦИАЛНИ МАНЕВРИ“ and the page numbers. One editorial change
//     (29.11.2026): the practice the PDF calls „Орган ресет“ is named as on
//     the site, „Рестарт на органите“, and links to its page.
//   • en — the reference translation in
//     Expectations/KUKO_WAY_what-to-expect_EN.md, same wording (with the
//     site's typographic quotes and apostrophes).
// One section per PDF page, in order. `eyebrow` is the page's small label,
// `navLabel` the label used in the page's in-page navigation (the footer
// label for pages 1–4; page 5 uses its eyebrow, „Грижа и възстановяване“).
// Not handbook text: content/start-here.ts stays unchanged.
export const practitionerGuide: PractitionerGuideSection[] = [
  {
    id: 'introduction',
    eyebrow: { bg: 'Ръководство за практикуващи', en: 'A Guide for Practitioners' },
    navLabel: { bg: 'Въведение', en: 'Introduction' },
    title: { bg: 'Какво да очакваш по пътя към себе си', en: 'What to Expect on Your Journey Back to Yourself' },
    paragraphs: [
      {
        bg: 'В KUKO WAY разглеждаме движението, дишането и осъзнатото присъствие като основа за изграждане на по-добра връзка със собственото тяло. Фасциалните маневри са възможност да насочиш вниманието си към физическите усещания, мислите и емоциите си.',
        en: 'At KUKO WAY, we see movement, breathing and mindful presence as the foundation for building a better connection with your own body. Fascial maneuvers are an opportunity to turn your attention to your physical sensations, your thoughts and your emotions.',
      },
      {
        bg: 'С включването на практиките в ежедневието е възможно да забележиш промени в подвижността, усещането за напрежение и общото си състояние. В някои дни може да изпитваш лекота и спокойствие, а в други — умора или необходимост от почивка.',
        en: 'As you make the practices part of your daily life, you may notice changes in your mobility, your sense of tension and your overall state. On some days you may feel lightness and calm; on others, tiredness or a need for rest.',
      },
      {
        bg: 'Преживяването е индивидуално и не следва предварително определен сценарий. Подкрепяй себе си чрез пълноценна почивка, подходящо движение и постепенно изграждане на устойчиви навици.',
        en: 'The experience is individual and does not follow a predetermined script. Support yourself with proper rest, suitable movement and the gradual building of lasting habits.',
      },
      {
        bg: 'Подхождай с търпение, постоянство и уважение към сигналите на тялото си. Целта не е да постигнеш конкретно усещане, а да развиваш способността си да го разпознаваш.',
        en: 'Approach it with patience, consistency and respect for your body’s signals. The goal is not to achieve a particular sensation, but to develop your ability to recognize it.',
      },
    ],
    highlight: { bg: 'Не търси пътя навън. Върни се към себе си.', en: 'Don’t look for the path outside. Return to yourself.' },
  },
  {
    id: 'physical',
    eyebrow: { bg: 'Физическо ниво', en: 'Physical Level' },
    navLabel: { bg: 'Физическо ниво', en: 'Physical level' },
    title: { bg: 'Какво може да усетиш в тялото си', en: 'What You May Feel in Your Body' },
    topics: [
      {
        title: { bg: 'Осъзнаване на движението', en: 'Awareness of Movement' },
        text: {
          bg: 'Фасциалните маневри могат да ти помогнат да разпознаеш области на напрежение, скованост и ограничена подвижност. При редовна практика е възможно да усетиш повече свобода и лекота в движението.',
          en: 'Fascial maneuvers can help you recognize areas of tension, stiffness and limited mobility. With regular practice, you may feel more freedom and ease in your movement.',
        },
      },
      {
        title: { bg: 'Индивидуални телесни реакции', en: 'Individual Body Responses' },
        text: {
          bg: 'Възможни са усещания за топлина или хлад, лекота или тежест, отпускане, умора или временен дискомфорт. Те могат да се различават според моментното ти състояние и натоварването.',
          en: 'You may experience sensations of warmth or coolness, lightness or heaviness, relaxation, tiredness or temporary discomfort. These can vary depending on how you are at the moment and how much strain you are under.',
        },
      },
      {
        title: { bg: 'Уважение към собствените граници', en: 'Respecting Your Own Limits' },
        text: {
          bg: 'Продължителното седене, физическото натоварване и стресът могат да повлияят на начина, по който усещаш тялото си. Практикувай без да преминаваш през болка или да насилваш движението.',
          en: 'Prolonged sitting, physical exertion and stress can affect the way you sense your body. Practise without pushing through pain or forcing the movement.',
        },
      },
      {
        title: { bg: 'Внимание към сигналите на тялото', en: 'Paying Attention to Your Body’s Signals' },
        text: {
          bg: 'При болка, гадене, замайване или необичайно изпотяване прекрати практиката. Ако симптомите продължават или се засилват, потърси медицинска оценка.',
          en: 'If you experience pain, nausea, dizziness or unusual sweating, stop the practice. If the symptoms persist or get worse, seek medical evaluation.',
        },
      },
    ],
    highlight: {
      bg: 'Движи се в собствен ритъм, с внимание към усещанията си и с уважение към границите на тялото.',
      en: 'Move at your own pace, paying attention to your sensations and respecting your body’s limits.',
    },
  },
  {
    id: 'mental',
    eyebrow: { bg: 'Ментално ниво', en: 'Mental Level' },
    navLabel: { bg: 'Ментално ниво', en: 'Mental level' },
    title: { bg: 'Какво може да се промени в мислите ти', en: 'What May Change in Your Thoughts' },
    topics: [
      {
        title: { bg: 'От напрежение към яснота', en: 'From Tension to Clarity' },
        text: {
          bg: 'Насочването на вниманието към движението и дишането може да създаде усещане за спокойствие и да подпомогне концентрацията. Това е възможност да погледнеш на ежедневните предизвикателства от различна перспектива.',
          en: 'Turning your attention to movement and breathing can create a sense of calm and support concentration. It is an opportunity to look at everyday challenges from a different perspective.',
        },
      },
      {
        title: { bg: 'Разпознаване на мисловните модели', en: 'Recognizing Thought Patterns' },
        text: {
          bg: 'При силни емоции мислите могат да се променят бързо. Наблюдавай повтарящите се убеждения и вътрешни разкази, без непременно да ги приемаш за факти.',
          en: 'When emotions run high, thoughts can change quickly. Observe recurring beliefs and inner narratives without necessarily accepting them as facts.',
        },
      },
      {
        title: { bg: 'Осъзнат избор на думи', en: 'Choosing Your Words Mindfully' },
        text: {
          bg: 'Обърни внимание на начина, по който описваш преживяванията си пред себе си и пред другите. Избирай думи, които отразяват реалното ти състояние и оставят пространство за промяна.',
          en: 'Pay attention to the way you describe your experiences to yourself and to others. Choose words that reflect your actual state and leave room for change.',
        },
      },
      {
        title: { bg: 'Наблюдение без прибързани изводи', en: 'Observing Without Jumping to Conclusions' },
        text: {
          bg: 'Разграничавай непосредственото усещане от обяснението, което му придаваш. Не приемай всяка реакция за признак на оздравяване и не пренебрегвай симптомите, които изискват внимание.',
          en: 'Distinguish the immediate sensation from the explanation you give it. Don’t take every reaction as a sign of healing, and don’t ignore symptoms that need attention.',
        },
      },
    ],
    highlight: {
      bg: 'Какво усещам в този момент? От какво имам нужда? Как мога да се погрижа за себе си?',
      en: 'What am I feeling right now? What do I need? How can I take care of myself?',
    },
  },
  {
    id: 'emotional',
    eyebrow: { bg: 'Емоционално ниво', en: 'Emotional Level' },
    navLabel: { bg: 'Емоционално ниво', en: 'Emotional level' },
    title: { bg: 'Какво може да се появи на емоционално ниво', en: 'What May Arise on an Emotional Level' },
    topics: [
      {
        title: { bg: 'Свързване с емоциите', en: 'Connecting with Your Emotions' },
        text: {
          bg: 'В ежедневието понякога потискаме чувствата си или реагираме импулсивно. Осъзнатото движение може да ни помогне да забележим емоциите и начина, по който ги преживяваме в тялото.',
          en: 'In everyday life, we sometimes suppress our feelings or react impulsively. Mindful movement can help us notice our emotions and the way we experience them in the body.',
        },
      },
      {
        title: { bg: 'Пространство за преживяването', en: 'Space for the Experience' },
        text: {
          bg: 'По време на практика е възможно да се появят радост, тъга, раздразнение, сълзи или спомени. Силните емоции не са задължителна част от практиката и не доказват освобождаване на травма.',
          en: 'During practice, joy, sadness, irritation, tears or memories may arise. Strong emotions are not a required part of the practice and are not proof of trauma release.',
        },
      },
      {
        title: { bg: 'Развитие на емоционална осъзнатост', en: 'Developing Emotional Awareness' },
        text: {
          bg: 'Постепенно можеш да разпознаваш по-добре ситуациите, които предизвикват емоционални реакции, и да избираш по-осъзнат начин да отговориш на тях.',
          en: 'Over time, you can become better at recognizing the situations that trigger emotional reactions, and at choosing a more mindful way to respond to them.',
        },
      },
      {
        title: { bg: 'Подкрепа при необходимост', en: 'Support When You Need It' },
        text: {
          bg: 'Ако преживяването стане прекалено интензивно, прекрати практиката. При продължително емоционално страдание или тревожни травматични спомени потърси подкрепа от квалифициран специалист.',
          en: 'If the experience becomes too intense, stop the practice. In case of prolonged emotional distress or disturbing traumatic memories, seek support from a qualified professional.',
        },
      },
    ],
    highlight: {
      bg: 'Не е необходимо да контролираш всяка емоция. Важно е да се научиш да я разпознаваш и да реагираш с грижа.',
      en: 'You don’t need to control every emotion. What matters is learning to recognize it and respond with care.',
    },
  },
  {
    id: 'discomfort',
    eyebrow: { bg: 'Грижа и възстановяване', en: 'Care and Recovery' },
    navLabel: { bg: 'Грижа и възстановяване', en: 'Care and recovery' },
    title: { bg: 'Какво да направиш, ако усетиш дискомфорт', en: 'What to Do If You Experience Discomfort' },
    cards: [
      {
        title: { bg: 'Почивка', en: 'Rest' },
        text: {
          bg: 'Прекрати практиката, седни или легни удобно и си осигури време за възстановяване.',
          en: 'Stop the practice, sit or lie down comfortably and give yourself time to recover.',
        },
      },
      {
        title: { bg: 'Спокойно дишане', en: 'Calm Breathing' },
        text: {
          bg: 'Дишай естествено, без усилие и без задържане на въздуха.',
          en: 'Breathe naturally, without effort and without holding your breath.',
        },
      },
      {
        title: { bg: 'Хидратация', en: 'Hydration' },
        text: { bg: 'Приемай вода според индивидуалните си нужди.', en: 'Drink water according to your individual needs.' },
      },
      {
        title: { bg: 'Самонаблюдение', en: 'Self-Observation' },
        text: {
          bg: 'Отбележи какво усещаш, кога се е появило и как се променя.',
          en: 'Note what you are feeling, when it started and how it is changing.',
        },
      },
      {
        title: { bg: 'Връзка с общността', en: 'Connecting with the Community' },
        text: {
          bg: 'Сподели преживяването си и задай въпросите си на екипа на KUKO WAY.',
          en: 'Share your experience and ask the KUKO WAY team your questions.',
        },
      },
      {
        title: { bg: 'По-лека практика', en: 'Gentler Practice' },
        text: {
          bg: 'След отшумяване на дискомфорта опитай седнали маневри или „Рестарт на органите“, ако са подходящи за теб.',
          en: 'Once the discomfort has passed, try seated maneuvers or “Organ Reset”, if they are suitable for you.',
        },
        link: { text: { bg: 'Рестарт на органите', en: 'Organ Reset' }, href: '/practices/restart-na-organite' },
      },
      {
        title: { bg: 'Възстановяване', en: 'Recovery' },
        text: {
          bg: 'Осигури си достатъчно сън, почивка или приятна топла вана.',
          en: 'Give yourself enough sleep, rest or a pleasant warm bath.',
        },
      },
      {
        title: { bg: 'Постепенно завръщане', en: 'Gradual Return' },
        text: {
          bg: 'Съобрази интензивността с усещанията си. Не продължавай през болка.',
          en: 'Match the intensity to how you feel. Don’t continue through pain.',
        },
      },
    ],
    warning: {
      title: { bg: 'Важно', en: 'Important' },
      text: {
        bg: 'При силна болка в гърдите, затруднено дишане, припадък или внезапни неврологични симптоми потърси спешна медицинска помощ (112). Практиките не заместват медицинската диагностика или лечение.',
        en: 'If you experience severe chest pain, difficulty breathing, fainting or sudden neurological symptoms, seek emergency medical help (112). The practices do not replace medical diagnosis or treatment.',
      },
    },
  },
];
