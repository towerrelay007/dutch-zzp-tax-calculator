# ZZP calculator → bilingual content site with neobank affiliates

Status: approved by user 2026-12-05 ("go")
Date: 2026-12-05

## Request

- 2026-12-05: "I created a website for ZZP tax and wan to earn money from it. add some affiliate link for ads to earn money. first check all formula and calculations are correct. second ask Codex to genreate human-frednly and non-AI genrated contents for this website and make all pages seo frendly to be indexed perfectly. third adding all generate context on pages like a small websites to attract more users  from search engines and other sources 4th, add a system to possible have one or more affiliation link to link to some neo banks in netherlnad and earn money from it 5th check which neobanks pay better and plan all requirements for it. also need to think for a good url for it as well"
- 2026-12-05 [who should land on the site: English-speaking expats, Dutch ZZP'ers, or both?]: "both"
- 2026-12-05 [build approach A/B/C]: "A, becuase it don't wan to have any extra cost raher than domain for it. and in fact it doesn't need to have any server and DB i belaive. so Github page or claudflare plage or any other works fon for it"
- 2026-12-05 [should the site cover tax year 2027?]: "since we are on Dec 2026, does it need to cover 2027?"
- 2026-12-05 [2027, display ads, identity on the site]: "yes add 2027, no display ads, show contact email only(like ads@domian.nl)"
- 2026-12-06: "for the guild page, are they realy good and beneficial content that user searchs? did you check google trends in last 2 years to verify it?"
- 2026-12-06 [run a Google Trends / autocomplete check of the guide topics?]: "go"
- 2026-12-06 [apply recommendations 1–7 of docs/research/2026-12-06-guide-keyword-check.md as one follow-up task?]: "go"

## Intent

The owner wants the existing free calculator to earn money. Visitors come from search in English (expat freelancers in NL) and in Dutch (Dutch ZZP'ers). Revenue comes from affiliate/referral links to business bank accounts (neobanks). The only allowed running cost is the domain. No server, no database.

Success: correct numbers, every page indexable in both languages, a set of genuinely useful guides that rank for ZZP questions, and bank recommendations with working, disclosed affiliate links that the owner can change in one file.

## Goals

1. Every rate, bracket, threshold and formula for 2025, 2026 and 2027 matches official Belastingdienst sources, each value with a source link in code.
2. A bilingual static site: `/en/…` and `/nl/…` URLs, fully rendered text in the HTML (no JS needed to read content), hreflang pairs, canonical URLs, sitemap, robots.txt, structured data.
3. About 12 guide articles per language (24 pages); 13 after the 2026-12-06 follow-up, written by Codex, natural and practical, linked to and from the calculator.
4. A partner system: one `partners.json` file drives every bank card, comparison table and in-article mention, with disclosure and `rel="sponsored noopener"`.
5. A research report on Dutch neobank affiliate/referral programs (payouts, requirements, legal points) and a domain shortlist.

## Non-goals

- Display ads (AdSense etc.). The user said "no display ads".
- A CMS, user accounts, a newsletter, comments, analytics with cookies.
- Buying the domain or signing up to affiliate programs: the owner does these (they need the owner's identity and bank details).

## Anti-goals (failure even if it works)

- Wrong tax numbers anywhere on the site.
- Hidden or misleading affiliate links (no disclosure, or banks ranked by payout while claiming to be neutral).
- Use of another site's brand ("thetax.nl", "thetax style") anywhere.
- Thin, keyword-stuffed or generic filler text; copied text from other sites.
- Any paid service, server, or database.
- Breaking the existing calculator, its URL-hash sharing, or its tests.

## Constraints

- Zero npm dependencies. Node's built-in modules only (`node:fs`, `node:path`, `node:test`).
- Hosting: GitHub Pages (current), deployed by a free GitHub Actions workflow that runs `node build.js` and publishes `dist/`. The output must also work on Cloudflare Pages unchanged (plain static files).
- The production domain is not chosen yet: the base URL lives in one `site.json` field, used by canonical, hreflang, sitemap and Open Graph tags.
- Existing calculator code (`js/tax-engine.js`, `js/app.js`, `js/i18n.js`) stays the source of truth; the build reuses `TRANSLATIONS` to pre-render calculator text.

## Approaches

- **A. Tiny dependency-free Node build script (chosen by user).** HTML fragments per article and language, one layout, script writes pages, sitemap, hreflang and partner cards. Keeps zero-dependency style and zero cost.
- B. Eleventy/Astro. Nicer Markdown authoring, but adds npm dependencies and a framework for ~30 pages. Rejected.
- C. Hand-written HTML pages. Header, footer and bank cards copied into ~30 files and drift. Rejected.

User picked A: "it don't wan to have any extra cost raher than domain".

## Design

### Part 1 — Tax correctness (first, before any content quotes numbers)
- Add tax year 2027 to `TAX_CONFIG`, the year selector and translations. The calculator offers 2025, 2026 and 2027; the default stays 2026 until 2027-05-01, then becomes 2027 (date check in code, so no redeploy is needed). Old hash links with `year=2025` (the existing hash parameter in app.js) keep working.
- 2027 values come from Belastingplan 2027 / belastingdienst.nl. Values not final on the day they are checked are listed by key in `TAX_CONFIG[2027].provisionalKeys` (e.g. `['zvwCap']`; empty array when all are final). While 2027 is the selected year and that list is not empty, the UI shows a "provisional 2027 figures" note in both languages. Each value has a source URL comment.
- Check every value in `TAX_CONFIG` (2025 and 2026) and the formulas in `calculateBox1Tax` / `calculateZZPTax` against belastingdienst.nl (and rijksoverheid.nl / Belastingplan where the Belastingdienst page is missing). Known suspects: 2025 `zvwRate` 0.0532 (believed 5.26%) and the 2025 arbeidskorting brackets (look like 2024 values).
- Also check formula logic: order of deductions (zelfstandigenaftrek capped at profit, startersaftrek, then MKB on profit after ondernemersaftrek), Zvw base, AHK/arbeidskorting phase-out, AOV deductibility treatment (AOV premiums are a personal deduction in Box 1, not a business cost — verify how the engine treats them), lijfrente as personal deduction.
- Each config value gets a one-line source comment (URL). Wrong values are fixed; each fix gets a test with the official example figure.
- README table and any UI text quoting rates are updated to match.

### Part 2 — Site build
Layout (my call, builder may adjust names):
```
site.json              baseUrl, site name, default lang, nav, footer links
partners.json          bank partners (see Part 4)
content/en/<slug>.html article fragments + front-matter-like JSON header comment
content/nl/<slug>.html same slugs or mapped via "alt" field for hreflang pairs
templates/layout.html  shared head, header, footer, language switch, disclosure
build.js               ~150-250 lines, writes dist/
dist/                  output, gitignored
```
- Root `/` → a small JS redirect page (no meta refresh, so the hash survives): it picks the language from `lang=` in the hash, then `navigator.language`, prefixes the base path, and keeps the hash. Both language links are visible as plain `<a>` for crawlers and no-JS users. It has `hreflang x-default` and `noindex`.
- Source of the calculator: root `index.html` moves to `templates/calculator.html` (the build renders it per language). `tests/app-dom.test.js` reads the template instead. Nothing at the repo root is served directly any more; `dist/` is the site.
- Internal links in fragments and templates use a `{{base}}` placeholder (e.g. `{{base}}/en/#rate=85`). The build replaces it with the path of `site.json.baseUrl`. A fragment link that starts with `/` without `{{base}}` fails the build.
- `/en/` and `/nl/` = calculator page with all `data-i18n` text pre-rendered in that language; `<html lang>` set; app.js starts in the page's language (URL path beats localStorage); language buttons become links to the other language's page with the same hash.
- `/en/guides/<slug>/`, `/nl/gidsen/<slug>/` (Dutch slugs in Dutch).
- Each page: unique `<title>` (≤ 60 chars) and meta description (≤ 160 chars), canonical, hreflang en/nl/x-default, Open Graph + Twitter tags, JSON-LD (`WebApplication` for the calculator, `Article` + `BreadcrumbList` for guides, `FAQPage` where a guide has an FAQ section).
- `sitemap.xml` with all URLs and hreflang alternates, `robots.txt` pointing to it, `404.html`.
- Remove "thetax" from title, badge, README and package.json.
- Tailwind stays on the CDN browser build (no build cost). Shortcut noted; precompiling CSS is a later speed project.

### Part 3 — Content (written by Codex, per user request)
- Codex (`codex-implementer`) writes the articles. Each article: written from a freelancer's practical point of view, concrete numbers and worked examples for 2026 and 2027 side by side that match the corrected engine, a "Last checked: <date>" line, links to official sources, a link to the calculator with a pre-filled hash where useful, no filler intros, no "In today's fast-paced world" style phrasing, Dutch written natively (not translated word-for-word).
- Proposed topics (12, both languages; builder/Codex may refine titles):
  1. ZZP net income 2026 and 2027: how much do you keep from €X/hour (worked examples)
  2. Zelfstandigenaftrek 2026/2027 and the urencriterium explained
  3. MKB-winstvrijstelling explained
  4. Zvw contribution for freelancers
  5. Startersaftrek: who qualifies
  6. BTW for ZZP: quarterly returns, 21%/9%, KOR
  7. Setting your hourly rate as a freelancer in NL
  8. Voorlopige aanslag: paying tax in advance
  9. AOV and pension (lijfrente/jaarruimte) for ZZP'ers
  10. Starting as a ZZP'er: KvK registration step by step (incl. expats)
  11. Best business bank account for ZZP'ers (comparison — partner page)
  12. Schijnzelfstandigheid / Wet DBA enforcement: what it means for you
- Every article page shows 1–3 related guides and a calculator call-to-action. Bank cards appear only where relevant (11, 10, 6, 7), not on every page.
- Honesty note in the spec, not on the site: the text is AI-written; quality target is "useful and accurate", which is what search engines rank.

### Part 3b — Search-demand follow-up (added 2026-12-06)
Source: `docs/research/2026-12-06-guide-keyword-check.md` (Google Trends NL 2024-12 → 2026-12, Google autocomplete). Apply its recommendations 1–7. Codex writes the new text. The pages are not live yet, so five slugs change to carry the searched words; pairIds stay. Exact strings (case-insensitive) are in AC-12.
1. EN calculator page: `<title>` and H1 lead with "Dutch tax calculator", name ZZP and the years 2025, 2026 and 2027 (same range as NL). The H1 comes from `TRANSLATIONS.en.appTitle`, so that string changes (the app header shows it too).
2. Net income: NL title + H1 use "Hoeveel belasting"; NL body adds an `<h2>` on "naast loondienst". EN title + H1 use "how much tax" (kept consistent with NL; small extra).
3. VAT: NL title + H1 use "btw-aangifte", EN title + H1 use "VAT return"; the body of both covers filing the quarterly return, with a belastingdienst.nl link.
4. Zelfstandigenaftrek and startersaftrek (both languages): "2026" and "2027" in title and H1.
5. New 13th guide pair `changes-2027`: what changes for ZZP'ers in 2027 (NL first, EN written separately). Every figure via `{{cfg}}`/`{{calc}}`; a non-figure change only with a rijksoverheid.nl, belastingdienst.nl or kvk.nl link next to it. Part 3 guide rules apply. No bank cards. It is in `related` of net-income, zelfstandigenaftrek and startersaftrek.
6. Bank guides: an `<h2>` "Is a business account required?" / "Is een zakelijke rekening verplicht?". Costs per bank: the existing comparison table already shows `monthlyFeeFrom`; no new placeholder and no hand-typed prices.
7. KvK guides: "eenmanszaak" in the H1 of both languages and in the NL title; an `<h2>` on registration cost with a kvk.nl link next to any fee.
8. Slug changes: NL `netto-inkomen` → `hoeveel-belasting-zzp`, `btw-en-kor` → `btw-aangifte-en-kor`, `zzp-inschrijven-kvk` → `eenmanszaak-inschrijven-kvk`; EN `net-income` → `how-much-tax-zzp`, `vat-kor` → `vat-return-and-kor`. All other slugs stay.

### Part 4 — Partner (affiliate) system
- `site.json` also holds `contactEmail` (shown on About, Disclosure, Privacy and the footer). Per the user: contact email only, no personal or business name anywhere. Until the domain is bought it is empty: the build prints a warning and leaves out every contact line and block (no placeholder text); the owner sets it (for example `ads@<domain>`).
- `partners.json`: array of `{ id, name, url (affiliate link), fallbackUrl (plain site), active, priority, monthlyFeeFrom, freePlan, englishApp, features: {en:[...], nl:[...]}, bestFor: {en, nl}, disclosureType: "affiliate"|"referral"|"none" }`.
- Rendering rules: `active: false` → the partner is hidden everywhere. Active with a non-empty `url` → the link uses `url`, gets `rel="sponsored noopener"` and a disclosure line. Active with an empty `url` → the link uses `fallbackUrl`, gets `rel="noopener"` and no sponsored label. `disclosureType: "none"` behaves like an empty `url`. Cards and the table sort by `priority` (the owner sets it by user criteria, not payout).
- Product data (`monthlyFeeFrom`, `freePlan`, `englishApp`, `features`) for the 5 banks: the implementer takes it from each bank's official NL pricing page, with a `checkedAt` date and `sourceUrl` per partner.
- Fragments place bank content with markers: `<!-- partners:cards ids="bunq,finom" -->` and `<!-- partners:table -->`. The build replaces markers; a marker naming an unknown id fails the build.
- Every page with a partner link shows a clear disclosure line near the links that names the paid brands on that page ("We earn a commission from Revolut and Finom if you open an account via these links. It does not change our ranking criteria." / Dutch equivalent) and a full `/en/disclosure/` + `/nl/openbaarmaking/` page linked in the footer.
- Links: `rel="sponsored noopener" target="_blank"`. No cookies, no tracking script of our own.
- Comparison ranks by stated criteria (cost, English app, features), not by payout.

### Part 5 — Research and domain
- Report at `docs/research/2026-12-05-neobank-affiliates.md`: programs, payouts, requirements, legal points, sign-up checklist for the owner, ranked recommendation. (Filled from manager research — see below.)
- Domain shortlist in the same report; the owner picks and registers. `site.json.baseUrl` is the only change after purchase (+ a `CNAME` file for GitHub Pages, generated by the build from baseUrl).

Research findings (full report: `docs/research/2026-12-05-neobank-affiliates.md`):
- The likely best earners for this audience are Revolut Business (Impact), Finom (Impact NL), bunq (financeAds), Qonto (direct, NL unclear) and Wise Business (Partnerize). Knab's program is closed. All payouts are unverified until the owner is approved.
- Initial `partners.json`: these 5, each with `fallbackUrl` set to the bank's public page and `url` empty until the owner pastes an approved link. With empty `url`, the card links to `fallbackUrl` with no sponsored label, so the site is honest before approval and earns after.
- Domain: owner's choice from the shortlist (manager's pick `zzphelder.nl`). Not needed to build: the site launches on github.io first.

### Pages added beyond articles
About (what the site is, method, sources, contact email; no name), Disclosure, Privacy (no cookies statement), 404. Both languages.

## Left to the builder
- Exact fragment metadata format, template mechanics, slug mapping.
- How app.js reads the page language.
- Article wording and final titles (Codex), within the rules above.

## Settled calls (manager's, not user's)
- GitHub Pages + Actions for hosting; Cloudflare-compatible output.
- 12 articles per language as the first batch; a 13th (2027 changes) added 2026-12-06.
- Codex writes content; Claude implementer writes code.
- Tailwind stays on CDN.
- Base path: `site.json.baseUrl` may include a path (today `https://towerrelay007.github.io/dutch-zzp-tax-calculator`). Every internal link, canonical, hreflang, sitemap and asset URL is built from it, so the site works on the github.io subpath before the domain is bought. The build writes `CNAME` only when baseUrl's host is not `*.github.io`.
- AOV and lijfrente: the user asked that all formulas be correct, so the engine follows the official rules, not only a note. If AOV premiums are a personal deduction (uitgaven voor inkomensvoorzieningen) and not a business cost, the engine stops lowering profit with them and deducts them from Box 1 taxable income after the ondernemersaftrek and MKB step. It applies the same treatment to Zvw only where the official rule says so. Old shared-hash links keep their inputs, and their results change to the correct figures. The engine returns AOV separately from operating expenses; the results table and the period breakdown card (`breakdownPeriods.*`, label `periodExpensesLabel`) both show operating expenses without AOV, and the results table shows a separate "Personal deductions (AOV, lijfrente)" row in both languages; the distribution bar groups AOV with pension. The Zvw treatment is verified and cited in a code comment.
- Language on old links: at the root redirect, `lang=` in the hash wins (so old shared links open in the language they were shared in), then `navigator.language`. The redirect keeps the hash. On `/en/` and `/nl/` the path wins, and app.js rewrites `lang=` in the hash to match.

## PM check

- PM-1 SURPRISE: display ads excluded without asking — Ruling: ask — answered by the user: "no display ads".
- PM-2 SURPRISE: user asked for "non-AI" content, spec says AI-written — Ruling: keep — Codex is an AI, so its text is AI-generated; the spec targets natural, practical, accurate writing, which is what search engines reward. Told to the user.
- PM-3 MISSING: contact details and brand-named disclosure — Ruling: fix — `contactEmail` in site.json; disclosure names the paid brands. Identity answered by the user: "show contact email only".
- PM-4 GUESS: AC-5 vs fallback links on `sponsored` — Ruling: fix — AC-5 now covers only links from a non-empty `url`.
- PM-5 GUESS: partners.json rules and bank data — Ruling: fix — rendering rules, sort order and data source defined in Part 4.
- PM-6 GUESS: AOV change in UI — Ruling: fix — separate row, bar grouping and cited Zvw rule defined.
- PM-7 GUESS: redirect mechanics, AC-3 scope — Ruling: fix — JS redirect keeps the hash; root and 404 are exempt and noindex.
- PM-8 GUESS: root index.html and subpath links — Ruling: fix — calculator moves to a template; `{{base}}` placeholder.
- PM-9 EXTRA: About/Privacy pages and thetax removal — Ruling: keep — affiliate networks review About/contact/privacy before approval, and another site's brand is a legal and search risk to the user's income. Told to the user.

Round 2 (changed sections):
- PM-1 SURPRISE: default year stays 2026 until 2027-05-01 — Ruling: keep — the manager proposed exactly this and the user answered "yes add 2027" to that proposal; named again at handover.
- PM-2 GUESS: how provisional is stored and shown — Ruling: fix — `provisionalKeys` list; note only while 2027 is selected.
- PM-3 GUESS: wrong hash parameter name — Ruling: fix — it is `year`.
- PM-4 MISSING: AC-7 and topics still 2026-only — Ruling: fix — both years required.
- PM-5 GUESS: empty contactEmail rendering — Ruling: fix — contact blocks omitted.
- PM-6 GUESS: period breakdown card and AOV — Ruling: fix — same split as the results table.

Rounds: 2 (agy-reviewer)

Part 3b follow-up (2026-12-06):
- PM-1 MISSING: AC-12 left several Part 3b items unchecked — Ruling: fix — AC-12 now lists every item.
- PM-2 GUESS: AC-12 wording vague (KvK either language, bank heading, VAT strings) — Ruling: fix — exact strings per language.
- PM-3 GUESS: "cost per bank from partners.json" impossible in body text — Ruling: fix — the existing table already shows monthlyFeeFrom; no new placeholder.
- PM-4 GUESS: 13th guide placement unclear, "12" left elsewhere — Ruling: fix — no bank cards, related links named, Goals and Settled calls updated.
- PM-5 GUESS: calculator H1 source — Ruling: fix — change TRANSLATIONS.en.appTitle; the app header shows the same text.
- PM-6 EXTRA: EN net-income and VAT retitles not in the research — Ruling: keep — keeps each pair consistent; cost is two titles.
- PM-7 SURPRISE: slug freeze unjustified while nothing is live — Ruling: fix — five slugs now carry the searched words (Part 3b item 8).
Rounds: 1 (agy-reviewer REVIEW_INVALID → claude-reviewer)

## Done when

- AC-1: Every `TAX_CONFIG` value for 2025, 2026 and 2027 has a source URL comment, and the values match the official sources. Check: `npm test` passes, including new tests with official example figures; owner spot-checks 3 values against the linked pages.
- AC-10: The calculator offers 2027; any 2027 value marked `provisional` shows the provisional note in both languages; the default year is 2026 before 2027-05-01 and 2027 from then on. Check: `npm test` (tests for the year default with a fixed date and for the provisional note).
- AC-11: No page shows a personal or business name for the operator; when `contactEmail` is set, it appears in the footer and on About, Disclosure and Privacy. Check: `tests/build.test.js`.
- AC-2: `node build.js` exits 0 with no npm install and writes `dist/` containing `/en/index.html`, `/nl/index.html`, 13 guide pages per language, about/disclosure/privacy pages per language, `404.html`, `sitemap.xml`, `robots.txt`. Check: `node build.js && node --test tests/build.test.js`.
- AC-3: Every generated HTML page except the root redirect and `404.html` (both `noindex`) has a unique title ≤ 60 chars, a meta description ≤ 160 chars, a canonical URL on `site.json.baseUrl`, hreflang en+nl+x-default that point to existing pages, valid JSON-LD (parses as JSON), and exactly one `<h1>`. Check: `tests/build.test.js` SEO test.
- AC-4: Calculator text is in the HTML for both languages without JS (e.g. `/nl/index.html` contains the Dutch label for hourly rate). Calculator still computes and URL-hash sharing still works. Check: build test + existing `tests/app-dom.test.js`; owner opens `/nl/` in a browser.
- AC-5: Changing one partner's `url` in `partners.json` and rebuilding changes every link to that bank on the site; every link built from a non-empty `url` has `rel` containing `sponsored`, and links built from `fallbackUrl` do not; an `active: false` partner appears nowhere; every page with a partner link contains the disclosure line; an unknown id in a marker fails the build. Check: `tests/build.test.js` partner tests.
- AC-6: The string "thetax" appears nowhere in the repo except git history and this spec's quotes. Check: `! grep -ri thetax --exclude-dir=.git --exclude-dir=docs .`
- AC-7: The 13 articles exist in both languages, each ≥ 700 words, with a "last checked" date, ≥ 1 official source link, a calculator link, worked examples for both 2026 and 2027, and every € figure for 2026 and 2027 that comes from the engine matches the corrected engine; an article quoting a provisional 2027 value says so. Check: build test word/link counts; owner reads 2 articles per language for tone.
- AC-8: A GitHub Actions workflow builds and deploys `dist/` to GitHub Pages on push to main. Check: owner sees a green run and the live site.
- AC-12: The Part 3b changes are on the branch (strings case-insensitive): EN calculator title and H1 contain "Dutch tax calculator", "ZZP", "2026" and "2027"; net-income title+H1 contain "Hoeveel belasting" (NL) / "how much tax" (EN), and NL body has an h2 containing "naast loondienst"; VAT title+H1 contain "btw-aangifte" (NL) / "VAT return" (EN) and each body links belastingdienst.nl; zelfstandigenaftrek and startersaftrek title+H1 contain "2026" and "2027" (both languages); pair `changes-2027` exists in both languages, passes the guide rules, has no partner marker, and is in `related` of net-income, zelfstandigenaftrek and startersaftrek; bank guides have an h2 containing "required" (EN) / "verplicht" (NL); KvK H1 contains "eenmanszaak" in both languages and the NL title too, and each KvK body links kvk.nl; the five slugs of Part 3b item 8 are as listed and all other slugs are unchanged. Check: `tests/content.test.js` test "search-demand titles and sections (AC-12)"; `npm test`.
- AC-9: `docs/research/2026-12-05-neobank-affiliates.md` exists with payouts + sources, requirements, legal points, an owner sign-up checklist, and a domain shortlist. Check: `test -f docs/research/2026-12-05-neobank-affiliates.md`; owner reads it.
