# SEO click-through fixes and four niche guides — design

Status: draft, 2026-12-17. Short design (a follow-up to `2026-12-05-zzp-content-site-affiliates-design.md`).

## Request
- 2026-12-17: "any thing you can add to improve the click or any iptimizatio nfor search enginge for SEO frendly and also include some more keywords(5+characters) that is unique and other wbsited didn't cover and generate some artcile for them" (with a link to the Search Console performance report)
- 2026-12-17 [Russian searchers reach the site with no Russian page; how far to go?]: "NL + EN only (Recommended)"
- 2026-12-17 [which proposed articles?]: "ZZP after AOV age, MKB % per year table, Net income tables, ZZP meaning + naast loondienst"
- Standing, 2026-12-05: "ask Codex to genreate human-frednly and non-AI genrated contents for this website and make all pages seo frendly to be indexed perfectly"
- Standing, from earlier in the project: "make sure you keep highest privacy and no mention any personal data or email or adress any where"

## Intent
Get the first real clicks from Google. Search Console (2026-12-06 → 12-15, sc-domain:zzphelder.nl): 1 click, 444 impressions, average position 66.9. The site mostly ranks too low to be clicked. Two levers:
1. **CTR:** pages that already rank in the top ~25 get titles and meta descriptions that match the exact searches they appear for.
2. **Ranking with less competition:** new or deeper content on searches the site already gets impressions for, where the big sites (Belastingdienst, KvK, banks, accountancy apps) give no direct answer.

## Evidence (Search Console, queries → current page, position)
- Top-25 positions: "zakelijke rekening zzp vergelijken" 3.5 and "vergelijk de beste zakelijke rekeningen voor zzp'ers" 7.5 (nl business-bank); "zelfstandigenaftrek mkb-winstvrijstelling" 7.0; "startersaftrek" 8.5, "startersaftrek 2027" 8.0; "inkomstenbelasting zzp berekenen" 12.8, "inkomstenbelasting berekenen zzp" 6.0; en starter-deduction 16.3, en mkb-profit-exemption 17.5, en zvw-contribution 18.7, nl over 22.3, en zzp-changes-2027 24.3.
- mkb-winstvrijstelling cluster: nl guide 80 impressions at position 78.6; searches carry years: "mkb winstvrijstelling 2019 / 2020 / 2021 / 2025 / 2026", "mkb-winstvrijstelling 2026 percentage (12,7)", "… berekenen", "voorwaarden …", "wanneer recht op …", "… urencriterium".
- "Hoeveel belasting" cluster (~25 variants, positions 90–100): "hoeveel hou je over als zzp", "hoeveel afdragen als zzp", "zzp bruto netto berekenen".
- ZZP meaning: "zzp in english", "zzp in het engels", "how to become a zzp in netherlands", "zzp netherlands", "что такое zzp".
- After pension age: "aow zzp", "aow en zzp pensioen", "premie wlz na pensioen".
- Alongside a job: earlier Trends/autocomplete check (`docs/research/2026-12-06-guide-keyword-check.md`) — "hoeveel belasting zzp naast loondienst".

## Goals
1. Title + meta description rewrites (slugs unchanged) for these pages and target queries. The description answers the query in its first words and gives a concrete hook (a year, a number via the page, "free calculator"):

   | Page | Target query | Title must contain | Description must contain |
   |---|---|---|---|
   | nl business-bank | zakelijke rekening zzp vergelijken | "zakelijke rekening", "vergelijken" | "vergelijk" |
   | nl zelfstandigenaftrek | zelfstandigenaftrek mkb-winstvrijstelling | "zelfstandigenaftrek", "2026", "2027" | "mkb-winstvrijstelling" |
   | nl + en startersaftrek | startersaftrek 2027 | "startersaftrek", "2026", "2027" | "startersaftrek" |
   | nl calculator (site.json) | inkomstenbelasting zzp berekenen | "inkomstenbelasting", "berekenen" | "berekenen" |
   | nl mkb-winstvrijstelling | mkb-winstvrijstelling 2026 percentage | "mkb-winstvrijstelling", "2026", "percentage" | "per jaar" |
   | en mkb-winstvrijstelling | mkb winstvrijstelling 2026 percentage | "MKB", "2026", "percentage" | "per year" |

   nl over, en zvw-contribution and en zzp-changes-2027 rank 18–25 but Search Console shows no query for them yet: out of scope.
2. Mkb-winstvrijstelling per year: add a percentage table 2019–2027 to the **existing** mkb guides (nl + en) under an H2 "percentage per jaar" / "percentage per year"; keep their existing worked examples. (Manager's call: the requested "MKB % per year table" goes into the existing page instead of a new page, so two pages do not compete for the same search.)
3. Four new guide pairs (nl + en, 8 pages):
   - **net-income-tables** — "Netto per uurtarief: wat houd je over als zzp'er?" Tables for €40, €60, €80 and €100 per hour × 2026 and 2027 × two scenarios: (a) 1,400 hours, `uc=1`; (b) 1,000 hours, `uc=0`. Fixed inputs in every cell: `exp=6000 aov=0 pension=0 sa=0`, stated above the table. 16 `{{calc … field=netAnnual}}` cells; the page may add other fields (e.g. tax) beside them.
   - **zzp-meaning** — NL "Wat is een zzp'er? Betekenis en hoe word je het", EN "What does ZZP mean? ZZP in English and how to become one".
   - **zzp-after-aow** — "Zzp'er na de AOW-leeftijd: belasting, AOW en pensioen" — what changes for income tax and premiums after AOW age, the Wlz premium, AOV, pension, the urencriterium still applying.
   - **zzp-alongside-job** — "Zzp naast loondienst: hoeveel belasting betaal je?" — how salary and profit add up in box 1, why the provisional assessment matters, urencriterium with a job, the startersaftrek. The existing "Naast loondienst" H2 in the net-income guide stays (a test requires it) but becomes a 2–3 sentence summary that links to this guide, so the deep page owns the query.

   Slugs: net-income-tables en `net-income-per-hourly-rate`, nl `netto-per-uurtarief-zzp`; zzp-meaning en `what-is-zzp`, nl `wat-is-een-zzper`; zzp-after-aow en `zzp-after-state-pension-age`, nl `zzp-na-aow-leeftijd`; zzp-alongside-job en `zzp-alongside-employment`, nl `zzp-naast-loondienst`.

   Every new guide meets the existing guide contract in tests/content.test.js (official source link, calculator link with year/aov/pension and rate+hours or mode=annual+rev, 2026 and 2027 `{{calc}}`/`{{cfg}}` placeholders, ≥ 8 paragraphs). zzp-after-aow and zzp-alongside-job meet it with `{{cfg}}` values (bracket limits, rates) and a calculator link clearly labelled as "your ZZP profit only"; no exemption from the contract.
4. Internal links: each new guide has `related` (≤ 3 pairIds) and links to the calculator. Links into existing guides are inline body links (`{{base}}/…` hrefs), so existing `related` arrays (max 3, test-fixed) stay as they are: net-income body → net-income-tables and zzp-alongside-job; nl/en aov-pension body → zzp-after-aow. `net-income-tables` is added to KEY_GUIDES in build.js (added, nothing removed).

## Non-goals / anti-goals
- No Russian, Polish or other third language (user: "NL + EN only").
- No new calculator features (no wage-income or AOW-age mode). Where the calculator cannot model a case (salary + profit; AOW age), the article says so plainly and gives no fake calculator numbers.
- No made-up keyword volumes, no keyword stuffing, no hidden text, no doorway pages.
- No personal data anywhere (standing privacy rule).
- No change to affiliate ranking or disclosure rules.

## Constraints
- Content is written by Codex (`codex-implementer`, per the standing user request); code and test changes by the normal implementer.
- Every engine number (2025–2027) in content uses `{{calc …}}` or `{{cfg …}}`; the existing "no hand-typed engine values" test must stay green.
- Numbers the engine does not hold (mkb % for 2019–2024, AOW-age rates, Wlz premium) are typed by hand, each with an official source link (belastingdienst.nl, rijksoverheid.nl, wetten.overheid.nl) and the "Last checked" date. 2027 figures that are not final say "voorlopig"/"provisional".
- Existing rules hold: banned-phrase list, title ≤ 60 and description ≤ 160 chars, FAQ JSON-LD from meta `faq`, hreflang pairs, NL written natively (not translated).
- Slugs of existing pages do not change (they are indexed). New slugs use the searched words.

## Approaches
- **A (chosen): fix meta on ranking pages + deepen the mkb guide + 4 new guide pairs.** Uses what Google already shows the site for.
- B: only write new articles. Rejected: leaves the quickest wins (pages already in the top 10) untouched.
- C: add a Russian section. Rejected by the user for now.

## Left to the builder
Article wording, H2 structure, FAQ entries, exact titles within the rules above and AC-1.

## PM check
- PM-1 MISSING: nl over / en zzp-changes-2027 had no query or AC; AC-1 skipped descriptions and nl mkb — Ruling: fix — Goal 1 table with queries; pages without a query declared out of scope; AC-1 checks descriptions and nl mkb.
- PM-2 GUESS: AC-1 words already present; no queries for some en pages — Ruling: fix — per-page query, title and description words; AC-1 also requires changed descriptions; en zvw dropped (no query).
- PM-3 MISSING: KEY_GUIDES and aov→zzp-after-aow links not in Done when — Ruling: fix — AC-5 extended.
- PM-4 GUESS: link mechanism vs related ≤ 3 — Ruling: fix — inline body links into existing guides; KEY_GUIDES add only.
- PM-5 GUESS: table inputs and cell count — Ruling: fix — inputs and 16 cells fixed in Goal 3 and AC-4.
- PM-6 GUESS: slugs undefined — Ruling: fix — slugs listed in Goal 3; AC-3 checks them.
- PM-7 SURPRISE: overlap with the net-income "Naast loondienst" section — Ruling: fix — section shrinks to a summary linking the new guide.
- PM-8 GUESS: two guides vs the guide contract — Ruling: fix — they meet it with `{{cfg}}` and a labelled profit-only calculator link.
- PM-9 SURPRISE: "MKB % per year" folded into the existing guide; worked calculation already exists; per-row dates unclear — Ruling: keep the fold (avoids two pages competing; told to the user), fix the rest — keep existing examples, `lastChecked` covers the dates.
Rounds: 1 (agy-reviewer)

## Done when
- AC-1: Each page in the Goal 1 table has the "title must contain" and "description must contain" words (case-insensitive); title ≤ 60 and description ≤ 160 chars; the descriptions differ from the 2026-12-09 versions. Check: `npm test` (new test in tests/content.test.js) and `git diff 687e3e4 -- content site.json`.
- AC-2: The nl and en mkb guides contain a table with one row per year 2019–2027; 2025–2027 values come from `{{cfg}}`; the table cites an official source for the hand-typed years, and the page's `lastChecked` is the date they were checked. Check: `npm test` (new test) and owner reading.
- AC-3: Four new guide pairs exist with the pairIds and slugs in Goal 3, listed in GUIDE_ORDER and the test's expectedSlugs, in the guides index and in the sitemap, with hreflang pairs. Check: `npm test`.
- AC-4: net-income-tables (nl, en) has exactly the 16 netAnnual cells of Goal 3 (rates 40/60/80/100 × years 2026/2027 × hours=1400 uc=1 / hours=1000 uc=0, all with exp=6000 aov=0 pension=0 sa=0) and no hand-typed euro result. Check: `npm test` (new test parses the `{{calc}}` cells).
- AC-5: Each new guide links to the calculator and has ≥ 2 `related` guides; net-income's body links to net-income-tables and zzp-alongside-job; aov-pension's body (nl, en) links to zzp-after-aow; KEY_GUIDES contains net-income-tables. Check: `npm test`.
- AC-6: zzp-after-aow and zzp-alongside-job say that the calculator does not model their case and contain no `{{calc}}` result presented as the answer for that case. Check: owner reading.
- AC-7: Build, all tests and the deploy pass; the 8 new URLs return 200 on zzphelder.nl. Check: `npm test` and `curl -s -o /dev/null -w '%{http_code}'` on each URL.
- AC-8: The new and changed texts read as natural, practical NL and EN without banned phrases. Check: `npm test` (banned list) and owner reading.
- AC-9: After deploy, the sitemap is resubmitted in Search Console and indexing is requested for the 8 new URLs. Check: owner (or manager in Chrome).
