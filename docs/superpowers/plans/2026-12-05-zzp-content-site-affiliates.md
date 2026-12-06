# ZZP Content Site + Neobank Affiliates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Correct the tax engine (2025–2027), turn the calculator into a bilingual static content site with SEO, a partner (affiliate) system and 12 guides per language.

**Architecture:** Source lives in `templates/`, `content/<lang>/`, `site.json`, `partners.json`. A dependency-free `build.js` (Node built-ins only) renders everything into `dist/`. A GitHub Action deploys `dist/` to GitHub Pages. The calculator JS (`js/`) is copied as-is and still runs client-side.

**Tech Stack:** Node ≥ 20 built-ins (`node:fs`, `node:path`, `node:test`, `node:url`), vanilla ES modules, Tailwind browser CDN (unchanged).

**Spec:** `docs/superpowers/specs/2026-12-05-zzp-content-site-affiliates-design.md` — read it before your task.

## Global Constraints

- Zero npm dependencies. `package.json` gets no `dependencies`/`devDependencies`.
- No server, no database, no cookies, no tracking script, no display ads.
- No operator name anywhere; only `site.json.contactEmail` (empty for now → contact blocks omitted, build prints a warning).
- The string `thetax` must not appear outside `.git/` and `docs/` after Task 3.
- Every tax value in `TAX_CONFIG` has a one-line source URL comment (belastingdienst.nl, rijksoverheid.nl, wetten.overheid.nl, or the Belastingplan).
- Partner links from a non-empty `url`: `rel="sponsored noopener" target="_blank"` + a disclosure line naming the paid brands on that page. Links from `fallbackUrl`: `rel="noopener"`, no sponsored label.
- Rank partners by `priority` only (owner sets it by user criteria, never by payout).
- `site.json.baseUrl` = `https://towerrelay007.github.io/dutch-zzp-tax-calculator` now; every internal URL derives from it.
- Test command for every task: `npm test` (runs `node --test tests/*.test.js`).

## Review Focus

1. Old shared links like `/#lang=nl&year=2025&rate=90…` hitting the root redirect must open `/nl/` with the same hash and year 2025 → Task 3 test `root redirect keeps hash and prefers hash lang`.
2. Blank/zero inputs and expenses above revenue must give 0, never NaN, in every result incl. the new `aovDeduction` and every period → Task 1 test `no NaN for zero and negative-profit inputs`.
3. On the github.io subpath every `href`/`src` starting with `/` must start with the base path (assets, js, favicon, nav) → Task 3 test `all root-relative URLs carry the base path`.
4. Quotes, `&`, `€` and Dutch characters in titles/descriptions must not break attributes or JSON-LD → Task 3 test `meta and JSON-LD escape special characters`.
5. Year default flips exactly at 2027-05-01 local time and a hash `year=` always wins → Task 2 test `defaultTaxYear boundary`.

---

### Task 1: Verify and correct the tax engine (2025, 2026) and split AOV

**Serves:** AC-1, AC-4
**TIER:** capable

**Files:**
- Modify: `js/tax-engine.js` (TAX_CONFIG 2025/2026 values + source comments; AOV handling; returned fields)
- Modify: `js/app.js` (render new AOV row; distribution bar grouping), `index.html` (new results row `outAovDed`; period card label), `js/i18n.js` (new keys en+nl; fix rate texts e.g. Zvw tooltip), `README.md` (rate table)
- Test: `tests/tax-engine.test.js`, `tests/app-dom.test.js`

**Interfaces:**
- Produces: `calculateZZPTax(inputs)` keeps every existing return field and adds `operatingExpenses` (number, excl. AOV) and `aovDeduction` (number). `totalExpenses` becomes operating expenses only. `breakdownPeriods.<p>.expenses` = operating expenses only; new `breakdownPeriods.<p>.aov`. Hash parameters unchanged.

- [ ] **Step 1:** Fetch the official pages and list every value in `TAX_CONFIG[2025]` and `[2026]` (brackets, rates, zelfstandigenaftrek, startersaftrek, MKB, Zvw rate + cap, AHK max/threshold/rate, arbeidskorting brackets) with the official figure and URL. Also confirm from official sources: (a) AOV premium is a personal deduction (uitgaven voor inkomensvoorzieningen), not a business cost; (b) whether it lowers the Zvw bijdrage-inkomen; (c) the base for arbeidskorting (arbeidsinkomen) and for the AHK phase-out. Write this list into the top comment block of `tax-engine.js`. Known suspects: 2025 `zvwRate` 0.0532, 2025 arbeidskorting brackets.
- [ ] **Step 2: Write failing tests** in `tests/tax-engine.test.js`:
  - `2025 config matches official values` — asserts each corrected 2025 value (e.g. `assert.equal(TAX_CONFIG[2025].zvwRate, <official>)`).
  - `arbeidskorting 2025 and 2026 match official bracket points` — at each bracket boundary the official amount (±1).
  - `AOV is a personal deduction, not a business cost` — inputs revenue 100000, opex 10000, aov 5000, urencriterium on, 2026: `profitBeforeDeductions === 90000`, `aovDeduction === 5000`, `totalExpenses === 10000`, `taxableIncomeBox1 === taxableProfit - 5000 - pension`, Zvw base per the cited rule.
  - `no NaN for zero and negative-profit inputs` — all-zero inputs and opex 50000 > revenue 20000: every numeric field and every `breakdownPeriods.*.*` is finite and ≥ 0 where it is an amount.
  - Update the existing `default calculation` expectations to the corrected engine (recompute; comment shows the arithmetic).
- [ ] **Step 3:** Run `npm test` → new tests FAIL.
- [ ] **Step 4:** Fix the values (each with source comment) and the AOV flow: profit no longer lowered by AOV; AOV deducted from Box 1 income together with pension; Zvw per the cited rule; `netAnnual = grossRevenue - operatingExpenses - zvw - tax - pension - aov`.
- [ ] **Step 5:** UI: add a results row "Personal deductions (AOV, lijfrente)" (id `outAovDed`, keys `rowPersonalDeductions` en/nl) that shows aov + pension and replaces the existing pension-only row text if one exists; period card label `periodExpensesLabel` = "Expenses" / "Kosten"; distribution bar puts AOV with pension. Fix every hard-coded rate text in `index.html`/`i18n.js` (e.g. Zvw tooltip "5.32%") to the corrected values. README table updated.
- [ ] **Step 6:** `npm test` → all PASS.
- [ ] **Step 7:** Commit `fix(tax): verify 2025/2026 values against official sources; AOV as personal deduction`.

**Bug-catch:** In `js/tax-engine.js`, add AOV back into `totalExpenses` (`operatingExpenses + aovInsurance`); `npm test` must fail on `AOV is a personal deduction, not a business cost`.

---

### Task 2: Add tax year 2027, provisional marking and date-based default year

**Serves:** AC-1, AC-10
**TIER:** standard

**Files:**
- Modify: `js/tax-engine.js`, `js/app.js`, `index.html` (button `taxYear2027`, element `provisionalNote`), `js/i18n.js` (`provisionalNote` en/nl)
- Test: `tests/tax-engine.test.js`, `tests/app-dom.test.js`

**Interfaces:**
- Consumes: Task 1 engine shape.
- Produces: `TAX_CONFIG[2027]` (same keys as 2026 + `provisionalKeys: string[]`; 2025/2026 get `provisionalKeys: []`). `export function defaultTaxYear(now = new Date()): 2026 | 2027` in `js/tax-engine.js` (2027 from 2027-05-01 local). `calculateZZPTax` accepts `taxYear` 2025|2026|2027; anything else → `defaultTaxYear()`. `export const SUPPORTED_YEARS = [2025, 2026, 2027]`.

- [ ] **Step 1:** Fetch Belastingplan 2027 / belastingdienst.nl 2027 values; note for each whether it is final today. Non-final keys go in `provisionalKeys`.
- [ ] **Step 2: Failing tests:** `2027 config has every 2026 key plus provisionalKeys`; `2027 values match sources` (asserts each value); `defaultTaxYear boundary` (`defaultTaxYear(new Date(2027,3,30,23,59)) === 2026`, `defaultTaxYear(new Date(2027,4,1,0,0)) === 2027`); `invalid taxYear falls back to defaultTaxYear`; `index.html has taxYear2027 button and provisionalNote` (app-dom).
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Implement. `app.js`: initial `state.taxYear = defaultTaxYear()`; hash `year=` accepts any of `SUPPORTED_YEARS`; `provisionalNote` visible only when the selected year's `provisionalKeys.length > 0`. Year buttons order 2027, 2026, 2025.
- [ ] **Step 5:** `npm test` → PASS. Commit `feat(tax): add 2027 with provisional marking and date-based default`.

**Bug-catch:** In `js/tax-engine.js`, change the `defaultTaxYear` cutover to `2027-06-01`; `npm test` must fail on `defaultTaxYear boundary`.

---

### Task 3: Static site build (layout, calculator pages per language, SEO, redirect, deploy)

**Serves:** AC-2, AC-3, AC-4, AC-6, AC-8, AC-11
**TIER:** capable

**Files:**
- Create: `build.js`, `site.json`, `templates/layout.html`, `templates/redirect.html`, `content/en/.gitkeep`, `content/nl/.gitkeep`, `.github/workflows/deploy.yml`, `tests/build.test.js`, `tests/fixtures/content/en/sample.html`, `tests/fixtures/content/nl/voorbeeld.html`
- Move: `index.html` → `templates/calculator.html` (git mv; body becomes the calculator section, head/header/footer come from layout)
- Modify: `js/app.js` (page language from `<html lang>` beats hash and localStorage; language buttons become `<a>` to the other language with the current hash; rewrite `lang=` in hash to match), `js/i18n.js` + `package.json` + `README.md` (remove "thetax"), `tests/app-dom.test.js` (read `templates/calculator.html`), `package.json` scripts `"build": "node build.js"`, `.gitignore` (`dist/`)

**Interfaces:**
- Produces:
  - `export async function build({ root = process.cwd(), contentDir = 'content', outDir = 'dist', now = new Date() } = {}): Promise<{ pages: Array<{ lang, url, file }>, warnings: string[] }>` in `build.js`; `node build.js` calls it and exits 1 on error.
  - `site.json`: `{ "baseUrl": "...", "siteName": {"en","nl"}, "contactEmail": "", "nav": {...}, "officialDomains": ["belastingdienst.nl","rijksoverheid.nl","kvk.nl","wetten.overheid.nl","ondernemersplein.overheid.nl"] }`.
  - Fragment format: file starts with `<!--meta {JSON} -->`. Meta: `{ "pairId": "net-income", "slug": "zzp-net-income", "type": "guide"|"page", "title": "...", "description": "...", "h1": "...", "lastChecked": "YYYY-MM-DD", "related": ["pairId",...], "faq": [{"q","a"}] (optional) }`. Guides render at `/en/guides/<slug>/` and `/nl/gidsen/<slug>/`; pages at `/en/<slug>/`, `/nl/<slug>/`. hreflang pairs by `pairId`.
  - Placeholders the build replaces in fragments and templates: `{{base}}` (path of baseUrl), `{{calc year=2026 rate=85 hours=1400 exp=5000 aov=0 pension=0 uc=1 sa=0 field=netAnnual}}` (runs `calculateZZPTax`, formats as € in the page language, rounded to whole euros; any missing param uses the calculator's default), `{{cfg year=2027 key=zelfstandigenaftrek}}` (formats config value; rates as %). If the key or the field is listed in that year's `provisionalKeys` (for `calc`: year 2027 with any provisional key), append " (provisional)" / " (voorlopig)". Unknown field/key → build error.
  - Build errors (exit 1): fragment root-relative link without `{{base}}`; duplicate `pairId`+lang; missing pair partner language; bad meta JSON; unknown placeholder.

- [ ] **Step 1: Failing tests** in `tests/build.test.js` (run `build()` with `contentDir: 'tests/fixtures/content'` into a temp `outDir`):
  - `writes calculator, redirect, 404, sitemap and robots` — files exist: `en/index.html`, `nl/index.html`, `index.html`, `404.html`, `sitemap.xml`, `robots.txt`, fixture guides.
  - `calculator text is pre-rendered per language` — `nl/index.html` contains `TRANSLATIONS.nl.hourlyRateLabel`; `en/index.html` contains `TRANSLATIONS.en.hourlyRateLabel`; `<html lang="nl">`.
  - `SEO tags on every indexable page` — unique `<title>` ≤ 60, description ≤ 160, canonical starting with baseUrl, hreflang en/nl/x-default each pointing to a file that exists in outDir, every `application/ld+json` block `JSON.parse`s, exactly one `<h1>`. Root and 404 have `noindex` and are skipped.
  - `meta and JSON-LD escape special characters` — fixture title with `"`, `&`, `€`, `ë` renders valid attributes and JSON-LD.
  - `all root-relative URLs carry the base path` — every `href|src="/...` begins with `/dutch-zzp-tax-calculator/`.
  - `root redirect keeps hash and prefers hash lang` — the redirect script, evaluated with a stubbed `location.hash = '#lang=nl&year=2025'` and `navigator.language='en-US'`, assigns `/dutch-zzp-tax-calculator/nl/#lang=nl&year=2025`; both language `<a>` links present.
  - `calc and cfg placeholders use the engine` — fixture `{{calc year=2026 rate=85 hours=1400 field=netAnnual}}` renders the same rounded figure as `calculateZZPTax`; a provisional 2027 key gets the suffix (stub `provisionalKeys` via fixture config if empty).
  - `build fails on a root-relative link without base`.
  - `CNAME only for custom domains` — github.io baseUrl → no `CNAME`; `https://zzphelder.nl` → `CNAME` contains `zzphelder.nl`.
  - `contact email omitted when empty, shown when set` (AC-11) and `no operator name` (layout has no name field).
  - `no thetax anywhere` — recursive scan of repo (excluding `.git`, `docs`, `node_modules`, `dist`) finds no `thetax` (case-insensitive).
  - `sitemap lists every indexable page with hreflang alternates`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `build.js` + templates. Calculator pages: render `templates/calculator.html` inside the layout, replace each `data-i18n` element's text with that language's translation (element text only; keep attributes). JSON-LD: `WebApplication` for calculator, `Article`+`BreadcrumbList` for guides, `FAQPage` when `faq` exists (the FAQ is also rendered visibly from meta). Guide pages show related guides and a calculator call-to-action. `404.html` and `robots.txt` (`Sitemap:` absolute URL). Copy `js/`, `favicon.svg` into `dist/`.
- [ ] **Step 4:** `.github/workflows/deploy.yml`: on push to `main` and `workflow_dispatch`; `actions/checkout@v4`, `actions/setup-node@v4` (node 20), `npm test`, `node build.js`, `actions/upload-pages-artifact@v3` (path `dist`), `actions/deploy-pages@v4`; permissions `pages: write`, `id-token: write`.
- [ ] **Step 5:** `npm test` → PASS; `node build.js` exits 0 (warning about empty contactEmail is expected). Commit `feat(site): dependency-free bilingual static build with SEO and Pages deploy`.

**Bug-catch:** In `build.js`, drop the base path prefix when replacing `{{base}}` (replace with empty string); `npm test` must fail on `all root-relative URLs carry the base path`.

---

### Task 4: Partner (affiliate) system

**Serves:** AC-5
**TIER:** standard

**Files:**
- Create: `partners.json`, `templates/partials/partner-card.html` (or inline template strings in `build.js` — implementer's choice)
- Modify: `build.js`
- Test: `tests/build.test.js`, fixtures under `tests/fixtures/content/` + `tests/fixtures/partners.json`

**Interfaces:**
- Consumes: `build()` from Task 3 (add option `partnersFile = 'partners.json'`).
- Produces: `partners.json` = array of `{ id, name, url, fallbackUrl, active, priority, monthlyFeeFrom, freePlan, englishApp, features: {en: string[], nl: string[]}, bestFor: {en, nl}, disclosureType: "affiliate"|"referral"|"none", sourceUrl, checkedAt }`. Markers in fragments: `<!-- partners:cards ids="bunq,finom" -->` and `<!-- partners:table -->` (all active, sorted by `priority` ascending). Disclosure line inserted once before the first partner block on a page, naming only partners on that page with a non-empty `url` and `disclosureType` ≠ `none`; if none qualify, no disclosure line.

- [ ] **Step 1:** Fill `partners.json` with the 5 banks from `docs/research/2026-12-05-neobank-affiliates.md` (Revolut Business, Finom, bunq, Qonto, Wise Business), `url: ""`, data from each bank's official NL pricing page with `sourceUrl` + `checkedAt: "2026-12-05"`; priorities set by cost, free plan, English app and features. Write the ranking criteria in a new README section "Partners" (JSON has no comments).
- [ ] **Step 2: Failing tests:** `sponsored only for affiliate urls` (fixture partner A with url, B empty: A links have `rel` containing `sponsored`, B links use fallbackUrl and lack `sponsored`); `changing url changes every link` (two builds with different `url`, all hrefs for that id differ, count equal); `inactive partner appears nowhere`; `disclosure names paid brands only`; `unknown id in marker fails the build`; `table sorted by priority`; `real partners.json is valid` (every field present, both languages).
- [ ] **Step 3:** `npm test` → FAIL. **Step 4:** Implement. **Step 5:** `npm test` → PASS. Commit `feat(partners): partners.json driven bank cards, table and disclosure`.

**Bug-catch:** In `build.js`, render `rel="sponsored noopener"` for all partner links regardless of `url`; `npm test` must fail on `sponsored only for affiliate urls`.

---

### Content tasks (5–8): Codex writes, per user request

All content tasks are dispatched to `codex-implementer` (user: "ask Codex to genreate … contents"). Shared rules for 5–8:
- Format: fragments per Task 3 meta format, in `content/en/` or `content/nl/`. Dutch is written natively, not translated sentence by sentence; Dutch slugs in Dutch.
- Each guide ≥ 700 words, `lastChecked: "2026-12-05"`, ≥ 1 link to an official domain from `site.json.officialDomains`, ≥ 1 calculator link `{{base}}/<lang>/#…` with a prefilled hash, worked examples for **both 2026 and 2027**, and **every engine-derived € figure or rate written as `{{calc …}}` / `{{cfg …}}`** — never typed by hand.
- Voice: a practical freelancer explaining to a peer. Short paragraphs, concrete numbers, real situations. No filler intros, no "In today's fast-paced world", no "delve", no "navigate the complexities", no bullet-list-only articles, no generic conclusions. Not tax advice: one plain sentence pointing to a belastingadviseur where a choice depends on personal facts.
- Partner markers only in the guides named below. Comparison text ranks by user criteria and says so.
- Topics (pairId): `net-income`, `zelfstandigenaftrek`, `mkb-winstvrijstelling`, `zvw`, `startersaftrek`, `btw-kor`, `hourly-rate`, `voorlopige-aanslag`, `aov-pension`, `start-zzp-kvk`, `business-bank`, `wet-dba`. Pages (type `page`): `about`, `disclosure` (nl slug `openbaarmaking`), `privacy`.
- Test added in Task 5 and used by all: `tests/content.test.js` — for every fragment in `content/`: meta valid, guide word count ≥ 700 (text without tags), `lastChecked` present, official link present, calculator link present, at least one `{{calc` or `{{cfg` with `year=2026` and one with `year=2027`, no banned phrases (list above, case-insensitive), and every `pairId` exists in both languages once Task 8 is done (test skips pairs missing in the other language until then, but fails if a pairId is duplicated within a language).

### Task 5: English guides 1–6 + content test
**Serves:** AC-7 · **TIER:** standard · **Files:** Create `content/en/{net-income,zelfstandigenaftrek,mkb-winstvrijstelling,zvw,startersaftrek,btw-kor}.html`, `tests/content.test.js`
- [ ] Write `tests/content.test.js` (rules above) → run → passes on empty dir, then write the 6 guides; `npm test` and `node build.js` PASS. Commit `content(en): guides 1-6`.
**Bug-catch:** In `content/en/zvw.html`, replace one `{{cfg …}}` with a hand-typed number and remove all `year=2027` placeholders; `npm test` must fail in `tests/content.test.js`.

### Task 6: English guides 7–12 + about, disclosure, privacy
**Serves:** AC-7, AC-11 · **TIER:** standard · **Files:** Create `content/en/{hourly-rate,voorlopige-aanslag,aov-pension,start-zzp-kvk,business-bank,wet-dba,about,disclosure,privacy}.html`
- `business-bank` contains `<!-- partners:table -->` and cards; `start-zzp-kvk` and `hourly-rate` may contain one `partners:cards` marker each. Do not edit Task 5 files. About: what the site is, how numbers are computed (engine + sources), contact via email placeholder block only (no name). Disclosure: how the site earns money (affiliate commissions), that ranking is by stated criteria, Reclamecode/ACM plain-language statement. Privacy: no cookies, no tracking, third-party bank sites set their own cookies after you click.
- [ ] Write → `npm test`, `node build.js` PASS → commit `content(en): guides 7-12 and site pages`.
**Bug-catch:** In `content/en/business-bank.html`, change the marker to `ids="nobank"`; `node build.js` must exit 1 and `npm test` must fail.

### Task 7: Dutch guides 1–6
**Serves:** AC-7 · **TIER:** standard · **Files:** Create `content/nl/` fragments for pairIds `net-income`, `zelfstandigenaftrek`, `mkb-winstvrijstelling`, `zvw`, `startersaftrek`, `btw-kor` (Dutch slugs, e.g. `zzp-netto-inkomen`).
- [ ] Write natively in Dutch (use the English versions only for which facts to cover) → `npm test`, `node build.js` PASS → commit `content(nl): gidsen 1-6`.
**Bug-catch:** In one new Dutch file, insert the banned phrase "in de snel veranderende wereld van vandaag"; `npm test` must fail.

### Task 8: Dutch guides 7–12 + over, openbaarmaking, privacy; enforce pairs
**Serves:** AC-7, AC-11, AC-3 · **TIER:** standard · **Files:** Create `content/nl/` for the remaining pairIds and pages; Modify `tests/content.test.js` (remove the "skip missing pair" allowance: every pairId must exist in both languages).
- [ ] Write → `npm test`, `node build.js` PASS; `dist/sitemap.xml` lists 24 guides + 6 pages + 2 calculators. Commit `content(nl): gidsen 7-12 en pagina's`.
**Bug-catch:** Delete `content/nl/<business-bank slug>.html`; `npm test` must fail on the pair check.

---

### Task 10: Search-demand follow-up (spec Part 3b)

**Serves:** AC-12, AC-2, AC-3, AC-7
**Writer:** Codex (content), per the user's request that Codex writes the content.

**Files:**
- Modify: `site.json` (calculator.en title/description), `js/i18n.js` (`appTitle` en, the calculator H1)
- Modify (both languages): net-income (`content/en/net-income.html`, `content/nl/netto-inkomen.html`), VAT (`vat-kor.html`, `btw-en-kor.html`), zelfstandigenaftrek (`zelfstandigenaftrek.html` ×2), startersaftrek (`starter-deduction.html`, `startersaftrek.html`), bank (`business-bank-account.html`, `zakelijke-rekening-zzp.html`), KvK (`register-zzp-kvk.html`, `zzp-inschrijven-kvk.html`)
- Create: `content/nl/zzp-2027.html` (pairId `changes-2027`, slug `wat-verandert-er-in-2027`) and `content/en/zzp-2027.html` (slug `zzp-changes-2027`); add `changes-2027` to `related` of net-income, zelfstandigenaftrek and startersaftrek (max 3 shown — replace the weakest); no partner marker in it
- Test: `tests/content.test.js`, `tests/build.test.js`

**Exact targets:** spec Part 3b items 1–8 and AC-12 (exact strings there). Each title ≤ 60 chars and unique. pairIds unchanged. Slug changes only as in Part 3b item 8; grep content/, templates/, build.js and tests/ for the old slugs and update every reference. `appTitle` en changes (check `tests/app-dom.test.js`).

- [ ] **Step 1:** Add test `search-demand titles and sections (AC-12)` to `tests/content.test.js` that reads the content meta (and the built EN calculator page) and asserts targets 1–7 above, plus the slug rules of Part 3b item 8. Update the guide count in `tests/build.test.js` ("every guide is linked from its language's index") 12 → 13 and in `tests/content.test.js` the sitemap count 34 → 36 (message: 26 guide URLs). Run `npm test` → the new test fails.
- [ ] **Step 2:** Make the content and title changes. Run `node build.js && npm test` → all pass.
- [ ] **Step 3:** Commit: `content: search-demand titles, 2027 changes guide, bank and KvK sections (en+nl)`.

**Bug-catch:** `content/en/vat-kor.html` — change the meta `title` back to "Dutch VAT and KOR for ZZP freelancers"; `node --test tests/content.test.js` must fail.

### Task 11: PM outcome follow-up (PM-2, PM-3, PM-4)

**Serves:** AC-12, AC-3
**Writer:** Codex (content).

**Files:** `site.json`, `js/i18n.js`, KvK guides (`content/en/register-zzp-kvk.html`, `content/nl/zzp-inschrijven-kvk.html` → rename to `eenmanszaak-inschrijven-kvk.html`), rename other fragments whose slug changed (`content/nl/netto-inkomen.html` → `hoeveel-belasting-zzp.html`, `content/nl/btw-en-kor.html` → `btw-aangifte-en-kor.html`, `content/en/net-income.html` → `how-much-tax-zzp.html`, `content/en/vat-kor.html` → `vat-return-and-kor.html`) with `git mv`; update any test that names these files. Tests: `tests/content.test.js`, `tests/i18n.test.js`.

- PM-3: EN calculator `<title>` and `TRANSLATIONS.en.appTitle` contain "self-employed" as well as the AC-12 strings, ≤ 60 chars (e.g. "Dutch tax calculator for self-employed (ZZP) 2025–2027").
- PM-4: KvK title and H1 in both languages contain both "ZZP" (or "zzp") and "eenmanszaak".
- PM-2: KvK cost section in both languages states the current KvK registration fee as an amount, with a kvk.nl link next to it and "as of <date>" (read the official kvk.nl page; if it cannot be read, keep the link-only text and say so in the report).
- [ ] Step 1: extend the AC-12 test with these three assertions (fails). Step 2: make the changes; `node build.js && npm test` green. Step 3: commit `content: PM follow-up — KvK fee, ZZP+eenmanszaak titles, self-employed calculator title`.

**Bug-catch:** `js/i18n.js` — remove "self-employed" from `TRANSLATIONS.en.appTitle`; `node --test tests/content.test.js tests/i18n.test.js` must fail.

## Owner steps after merge (not tasks)
Switch GitHub Pages source to "GitHub Actions"; buy the domain and set `site.json.baseUrl` + `contactEmail`; apply to affiliate programs (research report checklist); paste approved links into `partners.json`.
