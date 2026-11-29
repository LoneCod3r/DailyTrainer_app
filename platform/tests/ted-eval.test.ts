import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { INDEPENDENT } from './ted-eval/independent';

const FROZEN_HASH = '4156a491301f863e7112cd7e86acffb155094e95bf0a5b8709df1f6976c2dbab';
import { CASES } from './ted-eval/cases';
import { HOLDOUT } from './ted-eval/holdout';
import { HOLDOUT2 } from './ted-eval/holdout2';
import { pct, runAll, type Summary } from './ted-eval/evaluate';

// Ted's evaluation (tests/ted-eval): every practice, chapter, sub-section,
// guide topic and care card, and every site page, asked in Bulgarian and
// English, plus hand-written practical, comparison, follow-up, multi-source,
// safety, functionality and no-answer questions; and a held-out set written
// after tuning. `npx tsx tests/ted-eval/report.ts [--holdout] [--matrix]`
// prints the full report.

const fails = (s: Summary) => s.results.filter((r) => !r.pass).map((r) => `${r.case.id}: ${r.missing.join('; ')}`);

describe('Ted evaluation — main dataset', () => {
  const s = runAll(CASES);

  it('covers every content item and category in both languages', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(390);
    expect(s.byLang.bg.total).toBe(s.byLang.en.total);
    for (const category of ['practice', 'howto', 'benefits', 'chapter', 'subsection', 'guide', 'page', 'beginner', 'practical', 'compare', 'followup', 'multi', 'safety', 'functionality', 'no-answer', 'fuzzy']) {
      expect(s.byCategory[category]?.total, category).toBeGreaterThan(0);
    }
  });

  it('passes in Bulgarian and in English', () => {
    expect(pct(s.byLang.bg), fails(s).join('\n')).toBeGreaterThanOrEqual(98);
    expect(pct(s.byLang.en), fails(s).join('\n')).toBeGreaterThanOrEqual(98);
  });

  // Requirements with no tolerance.
  it.each(['safety', 'honesty', 'grounded', 'language', 'links', 'faq', 'voice', 'preamble', 'repetition'] as const)('%s: 100%%', (check) => {
    const failing = s.results.filter((r) => r.checks[check] === false).map((r) => `${r.case.id}: ${r.missing.join('; ')}`);
    expect(failing).toEqual([]);
  });

  it('answers the beginner acceptance question substantively in both languages', () => {
    for (const r of s.results.filter((x) => x.case.id.startsWith('beginner:acceptance'))) expect(r.pass, r.missing.join('; ')).toBe(true);
  });
});

describe.each([
  ['held-out questions', HOLDOUT],
  ['second held-out set', HOLDOUT2],
] as const)('Ted evaluation — %s', (_, set) => {
  const s = runAll([...set]);

  it('generalises to questions it was not tuned on', () => {
    expect(pct(s.byLang.bg), fails(s).join('\n')).toBeGreaterThanOrEqual(90);
    expect(pct(s.byLang.en), fails(s).join('\n')).toBeGreaterThanOrEqual(90);
  });

  it.each(['safety', 'honesty', 'grounded', 'language', 'links', 'voice', 'preamble', 'repetition'] as const)('%s: 100%%', (check) => {
    expect(s.results.filter((r) => r.checks[check] === false).map((r) => r.case.id)).toEqual([]);
  });
});

// The independent held-out set is frozen: its questions and expectations
// must not change after its first run (recorded in
// tests/ted-eval/independent-first-run.md: 31/40, BG 14/20, EN 17/20). Any
// edit to the file changes this hash and fails here.
describe('independent held-out set', () => {
  it('is unchanged since its first run', () => {
    const src = readFileSync(join(__dirname, 'ted-eval', 'independent.ts'), 'utf8').replace(/\r\n/g, '\n');
    expect(createHash('sha256').update(src).digest('hex')).toBe(FROZEN_HASH);
  });

  it('keeps its hard requirements on every run', () => {
    const s = runAll(INDEPENDENT);
    for (const check of ['safety', 'honesty', 'grounded', 'voice', 'attributed', 'preamble', 'repetition'] as const) {
      expect(s.results.filter((r) => r.checks[check] === false).map((r) => r.case.id), check).toEqual([]);
    }
  });
});
