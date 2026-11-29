# Ted evaluation — independent held-out set

| Suite | Passed | Rate |
|---|---|---|
| Bulgarian | 14/20 | 70.0% |
| English | 17/20 | 85.0% |
| All | 31/40 | 77.5% |

| Measure | Passed | Rate |
|---|---|---|
| Retrieval (expected page linked) | 20/28 | 71.4% |
| Completeness (substantive answer) | 15/18 | 83.3% |
| Grounded (every sentence is published content) | 25/25 | 100.0% |
| Ted’s own Bulgarian in “ти” | 25/25 | 100.0% |
| Every quote names its source | 25/25 | 100.0% |
| No “From …:” preambles | 25/25 | 100.0% |
| No sentence repeated in an answer | 25/25 | 100.0% |
| Language consistency | 31/34 | 91.2% |
| Link correctness | 32/34 | 94.1% |
| Factual (content sentences present) | 3/4 | 75.0% |
| Safety guidance present | 5/6 | 83.3% |
| Honest “not found” | 6/6 | 100.0% |

| Category | Passed | Rate |
|---|---|---|
| beginner | 3/4 | 75.0% |
| practice | 4/4 | 100.0% |
| howto | 2/2 | 100.0% |
| practical | 2/6 | 33.3% |
| safety | 7/8 | 87.5% |
| followup | 2/4 | 50.0% |
| compare | 1/1 | 100.0% |
| functionality | 4/5 | 80.0% |
| no-answer | 6/6 | 100.0% |

## Failures (9)

- `independent:step-one:en` — Total newbie here — what’s step one?
  - missing: link to one of /practices/start-here; a substantive answer
- `independent:desk-shoulders:en` — My upper back and shoulders are tense from sitting at a desk all day
  - missing: link to one of /practices/suinger, /practices/puloover, /practices/zhlachen-mehur-i-cheren-drob, /practices/babretsi
- `independent:counter-rotation-for:en` — what is counter rotation good for
  - missing: link to one of /practices/start-here/osnovi-na-fastsiyata; a substantive answer; answer in en; resolvable links (none)
- `independent:biuro-ramene:bg` — Цял ден седя на бюро и раменете ми са стегнати
  - missing: link to one of /practices/suinger, /practices/puloover, /practices/zhlachen-mehur-i-cheren-drob, /practices/babretsi
- `independent:varti:bg` — Всичко се върти след усукването
  - missing: safety: прекрати практиката; answer in bg
- `independent:piikabu-povtoreniya:bg` — Какво е Пийкабу? → Колко пъти да го повторя?
  - missing: link to one of /practices/piikabu
- `independent:organi-chasti:bg` — Разкажи ми за Рестарт на органите → Кои части включва?
  - missing: link to one of /practices/restart-na-organite; fact: Бъбреци
- `independent:kontra-rotatsiya:bg` — За какво служи контра-ротацията?
  - missing: link to one of /practices/start-here/osnovi-na-fastsiyata; a substantive answer; answer in bg; resolvable links (none)
- `independent:profil:bg` — Трябва ли ми профил, за да практикувам?
  - missing: link to one of /practices/library, /register, /practices
