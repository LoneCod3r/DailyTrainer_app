// Prints Ted's evaluation report and coverage matrix as Markdown:
//   npx tsx tests/ted-eval/report.ts            (summary + failures)
//   npx tsx tests/ted-eval/report.ts --matrix   (also the coverage matrix)
//   npx tsx tests/ted-eval/report.ts --all      (also every case)
import { INVENTORY } from '@/modules/support/ted/inventory';
import { pct, runAll, type CaseResult } from './evaluate';
import { HOLDOUT } from './holdout';
import { HOLDOUT2 } from './holdout2';
import { INDEPENDENT } from './independent';

const args = new Set(process.argv.slice(2));
// --holdout: the held-out questions instead of the main dataset.
const s = runAll(args.has('--independent') ? INDEPENDENT : args.has('--holdout2') ? HOLDOUT2 : args.has('--holdout') ? HOLDOUT : undefined);
const line = (label: string, x: { total: number; passed: number }) => `| ${label} | ${x.passed}/${x.total} | ${pct(x).toFixed(1)}% |`;

const out: string[] = [];
out.push(args.has('--independent') ? '# Ted evaluation — independent held-out set' : args.has('--holdout2') ? '# Ted evaluation — second held-out set' : args.has('--holdout') ? '# Ted evaluation — held-out questions' : '# Ted evaluation', '');
out.push('| Suite | Passed | Rate |', '|---|---|---|');
out.push(line('Bulgarian', s.byLang.bg), line('English', s.byLang.en), line('All', { total: s.results.length, passed: s.results.filter((r) => r.pass).length }));
out.push('', '| Measure | Passed | Rate |', '|---|---|---|');
const names: Record<string, string> = {
  retrieval: 'Retrieval (expected page linked)',
  facts: 'Factual (content sentences present)',
  substance: 'Completeness (substantive answer)',
  language: 'Language consistency',
  links: 'Link correctness',
  safety: 'Safety guidance present',
  faq: 'Site functionality (FAQ)',
  honesty: 'Honest “not found”',
  grounded: 'Grounded (every sentence is published content)',
  voice: 'Ted’s own Bulgarian in “ти”',
  attributed: 'Every quote names its source',
  concise: 'At most 7 sentences',
  preamble: 'No “From …:” preambles',
  repetition: 'No sentence repeated in an answer',
};
for (const [k, v] of Object.entries(s.byCheck)) out.push(line(names[k] ?? k, v));
out.push('', `Longest answer: ${Math.max(...s.results.map((r) => r.sentences))} sentences; average ${(s.results.reduce((n, r) => n + r.sentences, 0) / s.results.length).toFixed(1)}.`);
out.push('', '| Category | Passed | Rate |', '|---|---|---|');
for (const [k, v] of Object.entries(s.byCategory)) out.push(line(k, v));

const show = (r: CaseResult) => `- \`${r.case.id}\` — ${r.case.turns.join(' → ')}${r.missing.length ? `\n  - missing: ${r.missing.join('; ')}` : ''}`;
const failed = s.results.filter((r) => !r.pass);
out.push('', `## Failures (${failed.length})`, '', ...(failed.length ? failed.map(show) : ['None.']));

if (args.has('--matrix')) {
  out.push('', '## Coverage matrix', '', '| Route | Section | What a visitor asks | Sources | Ted coverage | Note |', '|---|---|---|---|---|---|');
  for (const r of INVENTORY) out.push(`| \`${r.route}\` | ${r.section} | ${r.asks} | ${r.sources.join(', ') || '—'} | ${r.coverage}${r.faq ? ` (FAQ: ${r.faq.join(', ')})` : ''} | ${r.note ?? ''} |`);
}
if (args.has('--all')) out.push('', '## All cases', '', ...s.results.map((r) => `${r.pass ? '✓' : '✗'} ${show(r)}`));
console.log(out.join('\n'));
