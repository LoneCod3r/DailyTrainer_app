// Ted's coverage matrix: every public route of the site, what a visitor may
// want to know there, where that information lives, and how Ted covers it.
// Kept as data so tests can check it against the real route files and the
// knowledge base, and the evaluation report can print it. Not loaded by the
// chat (nothing imports it at runtime).
//
// coverage:
//   indexed  — the content is in Ted's knowledge base and answered from it;
//   faq      — answered by the fixed FAQ (site functionality, prices,
//              programs, account, policies), deliberately not from content;
//   both     — FAQ answer plus the content behind it;
//   page     — Ted knows what the page is for (its own description) but its
//              items live in the database, so it can't list them;
//   excluded — not covered, with the reason.

export type Coverage = 'indexed' | 'faq' | 'both' | 'page' | 'excluded';

export type InventoryRow = {
  // Route pattern as in app/: [slug] segments kept.
  route: string;
  section: string;
  // What is published there.
  content: string;
  // What a visitor may ask about it.
  asks: string;
  // Where Ted reads it from.
  sources: string[];
  coverage: Coverage;
  // FAQ entries that answer it, if any.
  faq?: string[];
  note?: string;
};

export const INVENTORY: InventoryRow[] = [
  { route: '/', section: 'Home', content: 'Today’s practice, progress, latest articles, next meeting', asks: 'What is KUKO WAY, where do I start, what’s on today', sources: ['faq.ts'], coverage: 'faq', faq: ['about', 'start', 'navigation'], note: 'Personal and database-driven tiles; the brand and the start path are answered.' },
  { route: '/practices', section: 'Practice', content: 'Practice hub: Start Here, Feel Better Now, Programs, Library tiles; “About the practice” overview; disclaimer', asks: 'What is the practice, what are fascial maneuvers, is it for me, no experience needed?', sources: ['content/practice-overview.ts', 'dictionaries › practices'], coverage: 'both', faq: ['practices', 'audience'] },
  { route: '/practices/start-here', section: 'Start Here', content: 'The six steps of the beginner path with summaries', asks: 'Where do I start, what should I do first?', sources: ['content/start-here.ts', 'content/start-here-summaries.ts', 'dictionaries › startHere'], coverage: 'both', faq: ['start'] },
  { route: '/practices/start-here/[slug]', section: 'Start Here', content: 'Chapters: Introduction, What Is KUKO WAY?, Our Beliefs, Foundations of Fascia, Tips for Getting Started, What to Expect (+ the practitioner’s guide)', asks: 'Breathing, counter-rotation, locks, dizziness, nausea, emotions, seated practice, what to expect', sources: ['content/start-here.ts', 'content/practitioner-guide.ts'], coverage: 'indexed' },
  { route: '/practices/feel-better-now', section: 'Practice', content: 'Every top-level practice, “Open → Choose → Start”', asks: 'What is Feel Better Now, which practices are there?', sources: ['dictionaries › feelBetterNow', 'content/practices.ts'], coverage: 'indexed' },
  { route: '/practices/library', section: 'Practice', content: 'Practical guides, practices and published articles; its search also finds Learn chapters and programs', asks: 'How do I find a practice, what is in the Library?', sources: ['dictionaries › library'], coverage: 'both', faq: ['library', 'findPractice', 'browse'] },
  { route: '/practices/free-videos', section: 'Practice', content: 'Ten embedded videos from the KUKO WAY YouTube channel', asks: 'Are there videos, which ones?', sources: ['content/free-videos.ts', 'dictionaries › freeVideos'], coverage: 'both', faq: ['videos'], note: 'Titles are listed; they are never quoted as answers to health questions.' },
  { route: '/practices/[slug]', section: 'Practice', content: '23 practices: intro, benefits, steps, safety note; Organ Reset with 8 parts', asks: 'What is X, how do I do X, what is X good for, is X safe, which practice for my neck?', sources: ['content/practices.ts'], coverage: 'indexed' },
  { route: '/practices/programs', section: 'Programs', content: 'Reset Programs (1, 3, 7, 28 days), prices under feature flags', asks: 'What programs are there, how much, which to choose, practice vs program', sources: ['faq.ts', 'modules/commerce/catalog.ts'], coverage: 'faq', faq: ['programs', 'pricing', 'chooseProgram', 'difference', 'priceBeforePaying'], note: 'Program content is still placeholder (not published); never quoted.' },
  { route: '/practices/programs/[slug]', section: 'Programs', content: 'A program’s overview and days', asks: 'What does the 7-day reset include?', sources: ['faq.ts'], coverage: 'faq', faq: ['programs'], note: 'Placeholder content: Ted points to the Programs page.' },
  { route: '/practices/programs/[slug]/day/[day]', section: 'Programs', content: 'A program day (purchasers only)', asks: '—', sources: [], coverage: 'excluded', note: 'Paid, per-user content; not public.' },
  { route: '/learn', section: 'Learn', content: 'The ten handbook chapters that explain KUKO WAY (five of them have their page under Start Here)', asks: 'What is in Learn?', sources: ['faq.ts', 'dictionaries › learn'], coverage: 'faq', faq: ['learn'] },
  { route: '/learn/[slug]', section: 'Learn', content: 'Chapters: Development of the Training, What Is Fascia?, What Is a Fascial Maneuver?, Body Zones, Foundations of the Body', asks: 'What is fascia, the body zones, the 15-minute reset, perception, pressure', sources: ['content/start-here.ts'], coverage: 'indexed' },
  { route: '/journey', section: 'Journey', content: 'Progress, programs, recent practice, notes, favorites', asks: 'Where is my progress, are my notes private?', sources: ['faq.ts', 'dictionaries › journey'], coverage: 'both', faq: ['journey'] },
  { route: '/community', section: 'Community', content: 'Discussions, Courses, Member Meetings', asks: 'Is there a community?', sources: ['dictionaries › community'], coverage: 'indexed', faq: ['navigation'] },
  { route: '/community/discussions', section: 'Community', content: 'Member discussions (database)', asks: 'Can I ask other members?', sources: ['dictionaries › discussions'], coverage: 'page' },
  { route: '/community/discussions/new', section: 'Community', content: 'New discussion form', asks: 'How do I start a discussion?', sources: ['dictionaries › discussions'], coverage: 'page' },
  { route: '/community/discussions/[slug]', section: 'Community', content: 'A discussion thread (database)', asks: '—', sources: [], coverage: 'excluded', note: 'Member-written content in the database; not indexed, not quoted.' },
  { route: '/community/courses', section: 'Community', content: 'Courses (database)', asks: 'Are there courses?', sources: ['dictionaries › courses'], coverage: 'page' },
  { route: '/community/courses/[slug]', section: 'Community', content: 'A course (database)', asks: '—', sources: [], coverage: 'excluded', note: 'Database content; Ted describes the Courses page instead.' },
  { route: '/community/courses/[slug]/[moduleSlug]', section: 'Community', content: 'A course module (database)', asks: '—', sources: [], coverage: 'excluded', note: 'Database content.' },
  { route: '/community/courses/[slug]/[moduleSlug]/[lessonSlug]', section: 'Community', content: 'A lesson (database)', asks: '—', sources: [], coverage: 'excluded', note: 'Database content.' },
  { route: '/community/meetings', section: 'Community', content: 'Live member meetings (database)', asks: 'Are there live sessions?', sources: ['dictionaries › meetings'], coverage: 'page' },
  { route: '/community/meetings/[slug]', section: 'Community', content: 'A meeting (database)', asks: '—', sources: [], coverage: 'excluded', note: 'Database content.' },
  { route: '/blog', section: 'Latest Information', content: 'Articles and news (database)', asks: 'Are there articles?', sources: ['faq.ts', 'dictionaries › blog'], coverage: 'both', faq: ['articles'] },
  { route: '/blog/[slug]', section: 'Latest Information', content: 'An article (database)', asks: '—', sources: [], coverage: 'excluded', note: 'Database content; the in-browser search can’t read it.' },
  { route: '/account', section: 'Account', content: 'Account hub', asks: 'Where is my profile?', sources: ['faq.ts'], coverage: 'faq', faq: ['account'] },
  { route: '/account/settings', section: 'Account', content: 'Profile & Settings', asks: 'How do I change my password, language, photo?', sources: ['faq.ts'], coverage: 'faq', faq: ['account', 'login'] },
  { route: '/account/billing', section: 'Account', content: 'Payment method and invoices', asks: 'Where are my invoices?', sources: ['faq.ts'], coverage: 'faq', faq: ['paymentHelp', 'account'] },
  { route: '/account/membership', section: 'Account', content: 'Membership (sales hidden in V1)', asks: 'Is there a membership?', sources: ['faq.ts'], coverage: 'faq', faq: ['pricing'], note: 'Not advertised in V1; money questions get the pricing answer.' },
  { route: '/account/membership/success', section: 'Account', content: 'Checkout confirmation', asks: '—', sources: [], coverage: 'excluded', note: 'Transactional page.' },
  { route: '/account/donation', section: 'Support Us', content: 'Voluntary, one-off support', asks: 'How can I support KUKO WAY?', sources: ['dictionaries › account.donation'], coverage: 'indexed' },
  { route: '/terms', section: 'Legal', content: 'Terms and Conditions', asks: 'Where are the terms?', sources: ['faq.ts'], coverage: 'faq', faq: ['terms', 'policies'], note: 'Legal texts are linked, not quoted.' },
  { route: '/privacy', section: 'Legal', content: 'Privacy Policy', asks: 'How is my data handled?', sources: ['faq.ts'], coverage: 'faq', faq: ['privacy', 'policies'], note: 'Linked, not quoted.' },
  { route: '/cookies', section: 'Legal', content: 'Cookie Policy', asks: 'What about cookies?', sources: ['faq.ts'], coverage: 'faq', faq: ['cookies'], note: 'Linked, not quoted.' },
  { route: '/login', section: 'Account', content: 'Log in', asks: 'How do I log in?', sources: ['faq.ts'], coverage: 'faq', faq: ['login'] },
  { route: '/register', section: 'Account', content: 'Create an account', asks: 'How do I register?', sources: ['faq.ts'], coverage: 'faq', faq: ['register'] },
  { route: '/forgot-password', section: 'Account', content: 'Request a reset link', asks: 'I forgot my password', sources: ['faq.ts'], coverage: 'faq', faq: ['login'] },
  { route: '/reset-password', section: 'Account', content: 'Choose a new password (from the emailed link)', asks: '—', sources: ['faq.ts'], coverage: 'faq', faq: ['login'] },
  { route: '/verify-email', section: 'Account', content: 'Email verification', asks: 'How do I verify my email?', sources: ['faq.ts'], coverage: 'faq', faq: ['register'] },
];

// Every content module under modules/kuko-way/content and whether Ted reads
// it (the test checks this list against the folder).
export const CONTENT_MODULES: { file: string; indexed: boolean; note: string }[] = [
  { file: 'practitioner-guide.ts', indexed: true, note: 'Highest authority: the current client-approved guidance.' },
  { file: 'start-here.ts', indexed: true, note: 'The beginner’s handbook (Start Here and Learn chapters).' },
  { file: 'practices.ts', indexed: true, note: 'Intro, benefits, steps, safety note of every practice.' },
  { file: 'practice-overview.ts', indexed: true, note: 'Practice hub “About the practice”.' },
  { file: 'start-here-summaries.ts', indexed: true, note: 'Approved website summaries of the Start Here steps.' },
  { file: 'free-videos.ts', indexed: true, note: 'Video titles, listed for video questions only.' },
];
