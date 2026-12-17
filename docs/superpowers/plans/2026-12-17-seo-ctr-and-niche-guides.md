# SEO CTR fixes and four niche guides — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Better titles and descriptions on pages that already rank, a 2019–2027 mkb percentage table, and four new NL+EN guide pairs.

**Architecture:** Static site. Content fragments in `content/{en,nl}/*.html` start with a `<!--meta {json}-->` comment; `node build.js` renders them to `dist`. Engine numbers come from `{{calc …}}` and `{{cfg …}}` placeholders. Every task changes content and the tests that pin it, so the suite is green at the end of each task.

**Tech Stack:** Node (ESM), `node:test`, plain HTML fragments.

**Spec:** `docs/superpowers/specs/2026-12-17-seo-ctr-and-niche-guides-design.md`

## Global Constraints

- Content is written by Codex (`codex-implementer`), per the user's standing request: human-friendly, natural, non-AI-sounding NL and EN. NL is written natively, not translated.
- No personal data anywhere: no names, personal emails, addresses. The only contact address the site uses is the one already in `site.json`.
- Every engine number for 2025–2027 uses `{{calc …}}` or `{{cfg year=… key=…}}`. The test "no hand-typed engine values" must stay green.
- Numbers the engine does not hold (mkb % 2019–2024, AOW-age rates, Wlz premium) are typed by hand, each with an official source link (belastingdienst.nl, rijksoverheid.nl, wetten.overheid.nl). 2027 figures that are not final say "voorlopig" / "provisional".
- Title ≤ 60 chars, description ≤ 160 chars. No banned phrases (list in `tests/content.test.js`).
- Slugs of existing pages do not change.
- Guide contract (existing test): `lastChecked`, ≥ 700 words, ≥ 8 `<p>`, an official source link, a calculator link `{{base}}/<lang>/#…` with `year`, `aov`, `pension` and either `rate`+`hours` or `mode=annual`+`rev`, a `year=2026` and a `year=2027` placeholder.
- `related` has at most 3 pairIds. Existing guides' `related` arrays stay unchanged; links into existing guides are inline body links with `{{base}}/<lang>/<guides|gidsen>/<slug>/` hrefs.
- No new calculator features. No third language. No keyword stuffing.
- `lastChecked` for new and changed guides: `2026-12-17`.

## Review Focus

1. Hand-typed numbers that happen to equal an engine value (for example "12,7%" for an older year) — the "no hand-typed engine values" test must stay green; use `{{cfg}}` for 2025–2027 only.
2. An AOW or salary article that shows a `{{calc}}` result as the answer for that case — the calculator models ZZP profit only; text must say so (AC-6).
3. The two-language counts: every new pairId exists in both `en` and `nl`, or hreflang and the sitemap break.
4. Titles with typographic apostrophes (’) vs straight (') — the meta-word test is case-insensitive and should match either.
5. The sitemap URL count in "site is complete" grows by 2 per new pair (36 → 44 at the end).

---

### Task 1: CTR meta rewrites

**Serves:** AC-1
**Bug-catch:** `content/nl/zakelijke-rekening-zzp.html` — remove "vergelijken" from the title; `npm test` must fail on the new "CTR meta targets" test.

**Files:**
- Modify (meta only): `content/nl/zakelijke-rekening-zzp.html`, `content/nl/zelfstandigenaftrek.html`, `content/nl/startersaftrek.html`, `content/en/starter-deduction.html`, `content/nl/mkb-winstvrijstelling.html`, `content/en/mkb-winstvrijstelling.html`, `site.json` (`calculator.nl.title`, `calculator.nl.description`)
- Test: `tests/content.test.js` (new test)

- [ ] **Step 1: Write the failing test** `test('CTR meta targets (AC-1)')` in `tests/content.test.js`. Table (pairId per lang → title words, description words), matched case-insensitively:

| lang | pairId | title must contain | description must contain |
|---|---|---|---|
| nl | business-bank | "zakelijke rekening", "vergelijken" | "vergelijk" |
| nl | zelfstandigenaftrek | "zelfstandigenaftrek", "2026", "2027" | "mkb-winstvrijstelling" |
| nl | startersaftrek | "startersaftrek", "2026", "2027" | "startersaftrek" |
| en | startersaftrek | "startersaftrek", "2026", "2027" | "startersaftrek" |
| nl | mkb-winstvrijstelling | "mkb-winstvrijstelling", "2026", "percentage" | "per jaar" |
| en | mkb-winstvrijstelling | "MKB", "2026", "percentage" | "per year" |
| nl | calculator (`SITE.calculator.nl`) | "inkomstenbelasting", "berekenen" | "berekenen" |

Each title ≤ 60 and description ≤ 160 chars.
- [ ] **Step 2:** `npm test` → the new test FAILS.
- [ ] **Step 3:** Rewrite the titles and descriptions. Each description answers the search in its first words and gives a concrete hook (a year, "gratis calculator", "per jaar"). H1s may stay. Keep the existing tests green (zelfstandigenaftrek/startersaftrek titles and H1s contain 2026 and 2027; the EN calculator title phrases in "search-demand titles").
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** Commit `content: match titles and descriptions to the searches pages rank for`.

### Task 2: Mkb percentage per year table

**Serves:** AC-2
**Bug-catch:** `content/en/mkb-winstvrijstelling.html` — delete the 2021 row; `npm test` must fail on "mkb percentage table (AC-2)".

**Files:**
- Modify: `content/nl/mkb-winstvrijstelling.html`, `content/en/mkb-winstvrijstelling.html`
- Test: `tests/content.test.js`

- [ ] **Step 1: Write the failing test** `test('mkb percentage table (AC-2)')`: for nl and en, the body has an `<h2>` containing "percentage per jaar" (nl) / "percentage per year" (en), followed by a `<table>`; the table has one `<tr>` whose first cell is each year 2019…2027 (9 rows); the rows for 2025, 2026, 2027 contain `{{cfg year=<y> key=mkbRate}}`; the body has an official-domain link; `meta.lastChecked === '2026-12-17'`.
- [ ] **Step 2:** `npm test` → FAILS.
- [ ] **Step 3:** Add the H2, a short intro, the table (year | percentage, hand-typed 2019–2024 values checked against an official source, 2027 marked voorlopig/provisional) and the source link. Keep every existing worked example.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `content: add the mkb-winstvrijstelling percentage per year 2019-2027`.

### Task 3: Net income per hourly rate guide pair

**Serves:** AC-3, AC-4, AC-5
**Bug-catch:** `content/nl/netto-per-uurtarief-zzp.html` — change one cell from `rate=80` to `rate=85`; `npm test` must fail on "net income tables (AC-4)".

**Files:**
- Create: `content/en/net-income-per-hourly-rate.html` (pairId `net-income-tables`, slug `net-income-per-hourly-rate`), `content/nl/netto-per-uurtarief-zzp.html` (slug `netto-per-uurtarief-zzp`)
- Modify: `build.js` (GUIDE_ORDER: insert `'net-income-tables'` after `'net-income'`; KEY_GUIDES: append `'net-income-tables'`), `tests/build.test.js:995` (its KEY_GUIDES copy), `tests/content.test.js` (expectedGuides, expectedSlugs, sitemap count 36→38 and the message)

- [ ] **Step 1: Write the failing test** `test('net income tables (AC-4)')`: for nl and en, collect every `{{calc …}}` in the body with `field=netAnnual`; the set of `(rate, year, hours, uc)` equals exactly the 16 combinations rate ∈ {40,60,80,100} × year ∈ {2026,2027} × (hours=1400,uc=1 | hours=1000,uc=0); every one of them has `exp=6000 aov=0 pension=0 sa=0`. `plainText(body)` has no `€` followed by a digit (no hand-typed euro result). `meta.related.length >= 2`. Add `'net-income-tables'` to expectedGuides and to expectedSlugs (en/nl slugs above). Update sitemap count to 38.
- [ ] **Step 2:** `npm test` → FAILS.
- [ ] **Step 3:** Write the guides: what you keep at each rate, the fixed inputs stated above the tables, why 1,225 hours matters, a calculator link with the user's own inputs, an official source link, ≥ 700 words, FAQ. Update GUIDE_ORDER and KEY_GUIDES.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `content: add net income per hourly rate tables (nl, en)`.

### Task 4: What is a ZZP'er guide pair

**Serves:** AC-3, AC-5
**Bug-catch:** `content/en/what-is-zzp.html` — change the slug to `what-is-a-zzp`; `npm test` must fail on the expectedSlugs check.

**Files:**
- Create: `content/en/what-is-zzp.html` (pairId `zzp-meaning`, slug `what-is-zzp`), `content/nl/wat-is-een-zzper.html` (slug `wat-is-een-zzper`)
- Modify: `build.js` (GUIDE_ORDER: `'zzp-meaning'` first), `tests/content.test.js` (expectedGuides, expectedSlugs, sitemap count → 40)

- [ ] **Step 1:** Add the pairId and slugs to the tests; add `assert.ok(meta.related.length >= 2)` for each new guide pairId (one shared loop over the new pairIds that later tasks extend). Sitemap 40.
- [ ] **Step 2:** `npm test` → FAILS.
- [ ] **Step 3:** Write the guides. NL title close to "Wat is een zzp'er? Betekenis en hoe word je het"; EN close to "What does ZZP mean? ZZP in English and how to become one". Cover the meaning, ZZP in English, the steps to start (KvK, btw, ondernemer for income tax), a calculator link, official links (kvk.nl, belastingdienst.nl), FAQ.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `content: add what is a zzp'er guide (nl, en)`.

### Task 5: ZZP after state pension age guide pair

**Serves:** AC-3, AC-5, AC-6
**Bug-catch:** `content/nl/aov-en-pensioen.html` — remove the inline link to `zzp-na-aow-leeftijd`; `npm test` must fail on the inline-link test.

**Files:**
- Create: `content/en/zzp-after-state-pension-age.html` (pairId `zzp-after-aow`), `content/nl/zzp-na-aow-leeftijd.html`
- Modify: `content/en/aov-and-pension.html`, `content/nl/aov-en-pensioen.html` (one inline body link each to the new guide), `build.js` (GUIDE_ORDER: after `'aov-pension'`), `tests/content.test.js` (expectedGuides, expectedSlugs, sitemap → 42, inline-link test)

- [ ] **Step 1:** Add pairId/slugs; test `test('inline links to new guides (AC-5)')`: `aov-pension` body (nl, en) has an href ending in `/<guides|gidsen>/<zzp-after-aow slug>/`. Sitemap 42.
- [ ] **Step 2:** `npm test` → FAILS.
- [ ] **Step 3:** Write the guides: what changes after AOW age (lower first bracket rate — no AOW premium; `{{cfg}}` for 2026/2027 values the engine holds, hand-typed + sourced for the rest), Wlz premium, AOV and pension, the urencriterium still applying. State plainly that the calculator does not model AOW age; label the calculator link as "your ZZP profit only" / "alleen je zzp-winst". No `{{calc}}` result presented as the answer for someone over AOW age.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `content: add zzp after state pension age guide (nl, en)`.

### Task 6: ZZP alongside employment guide pair

**Serves:** AC-3, AC-5, AC-6
**Bug-catch:** `content/en/how-much-tax-zzp.html` — remove the inline link to `zzp-alongside-employment`; `npm test` must fail on the inline-link test.

**Files:**
- Create: `content/en/zzp-alongside-employment.html` (pairId `zzp-alongside-job`), `content/nl/zzp-naast-loondienst.html`
- Modify: `content/nl/hoeveel-belasting-zzp.html`, `content/en/how-much-tax-zzp.html` (the "Naast loondienst" / EN equivalent H2 shrinks to a 2–3 sentence summary linking the new guide; add an inline link to net-income-tables), `build.js` (GUIDE_ORDER: after `'net-income-tables'`), `tests/content.test.js` (expectedGuides, expectedSlugs, sitemap → 44, extend the inline-link test)

- [ ] **Step 1:** Add pairId/slugs; extend the inline-link test: `net-income` body (nl, en) links to the net-income-tables slug and the zzp-alongside-job slug. Sitemap 44. Keep the existing `<h2>Naast loondienst` assertion.
- [ ] **Step 2:** `npm test` → FAILS.
- [ ] **Step 3:** Write the guides: salary and profit add up in box 1, loonheffing already withheld, why the voorlopige aanslag matters, the urencriterium with a job, the startersaftrek. `{{cfg}}` for bracket limits/rates 2026 and 2027. State plainly that the calculator does not model salary; label the calculator link "your ZZP profit only" / "alleen je zzp-winst". Shrink the net-income section and add the two inline links.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `content: add zzp alongside employment guide (nl, en)`.

### After the tasks (manager)

- Merge and deploy (with the user's choice from finishing-a-development-branch), then `curl -s -o /dev/null -w '%{http_code}'` on the 8 new URLs (AC-7).
- Resubmit the sitemap and request indexing for the 8 URLs in Search Console (AC-9).
