# Task 7 report: hourly rate, provisional assessment, AOV and pension

## Status

Complete. Six bilingual guide fragments were added and the content contract test now also rejects an unknown active partner id in a `partners:cards` marker.

## Files changed

- `content/nl/uurtarief-bepalen.html` — 888 words
- `content/en/set-freelance-hourly-rate.html` — 851 words
- `content/nl/voorlopige-aanslag-zzp.html` — 765 words
- `content/en/provisional-tax-assessment.html` — 813 words
- `content/nl/aov-en-pensioen.html` — 704 words
- `content/en/aov-and-pension.html` — 749 words
- `tests/content.test.js` — checks every `partners:cards` id against active `partners.json` entries, so a bad content marker fails `npm test` as well as the build.

All guides have `lastChecked: "2026-12-05"`, a canonical official source link with no query string, a reproducible calculator hash, and engine-rendered examples for 2026 and 2027.

## Outlines

### hourly-rate

Dutch (written first):

1. Begin met factureerbare uren, niet met je werkweek
2. Van privédoel naar omzetdoel
3. Werk het uit met een concreet jaar
4. Wat verander je als de uitkomst te laag is?
5. Houd belastinggeld buiten je gewone saldo

English:

1. Price the year before you price an hour
2. VAT sits on top, not inside the target
3. An expat developer's two-year check
4. Test scope and utilisation, not only price
5. Separate tax cash from operating cash

### voorlopige-aanslag

Dutch (written first):

1. Waarom je niet op de definitieve aanslag wilt wachten
2. Welke gegevens vul je in?
3. Maak eerst een eigen jaarinschatting
4. Betalen in maandelijkse termijnen
5. Belastingrente en de definitieve afrekening

English:

1. The cash-flow problem it solves
2. Use current figures, not last year's bank balance
3. Build a sensible number before you submit
4. Read the assessment, then pay its schedule
5. Tax interest and the final assessment

### aov-pension

Dutch (written first):

1. AOV: aftrek nu, belasting over de uitkering later
2. Lijfrente begint met jaarruimte
3. Dezelfde omzet, met en zonder persoonlijke aftrek
4. Kies dekking en inleg los van het belastingvoordeel

English:

1. Why AOV does not reduce your business profit
2. Lijfrente is only deductible within pension space
3. See the Zvw difference in a worked example
4. Choose cover and saving amount before looking at relief

## Official URL checks

Fetched on 2026-12-05 with `curl -L`; all are canonical URLs without query strings and returned HTTP 200.

- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/btw_berekenen_aan_uw_klanten/btw_berekenen/btw_tarief/`
- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/inkomstenbelasting_voor_ondernemers/arbeidsongeschiktheidsverzekering-voor-ondernemers`
- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/standaard_functies/prive/contact/rechten_en_plichten_bij_de_belastingdienst/belastingrente/belastingrente_betalen_bij_inkomstenbelasting`
- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/hulpmiddel-lijfrentepremie-2016-en-daarna`
- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/nl/betalenenontvangen/content/wanneer-moet-ik-betalen`
- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/nl/startende-ondernemer/content/startende-ondernemer-is-het-verstandig-een-voorlopige-aanslag-inkomstenbelasting-aan-te-vragen`
- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/nl/voorlopige-aanslag/content/hoe-kan-ik-mijn-voorlopige-aanslag-wijzigen`
- 200 — `https://www.belastingdienst.nl/wps/wcm/connect/nl/voorlopige-aanslag/content/tot-wanneer-voorlopige-aanslag-aanvragen-wijzigen`

## Verification

- `npm test`: passed, 91 tests passed, 0 failed.
- `node build.js`: passed; built 22 pages. Expected existing warnings remain for missing about/disclosure/privacy fragments and empty contact email.
- `git diff --check`: passed.
- Required bug catch: temporarily changing the English hourly-rate marker to `ids="nobank"` made `node build.js` exit 1 with `unknown partner id "nobank"`; it also made `npm test` fail in `tests/content.test.js` with `unknown active partner id "nobank"`. The valid marker was restored before final verification.

## Concerns

None. The 2027 comparisons are explicitly described as provisional, because the legislative status in the tax engine remains provisional.

---

## Fix round 1 — outlines prepared before rewrite

### hourly-rate

Dutch H2 order: `Hoeveel factureerbare uren kun je veilig plannen?` → `Welk omzetdoel hoort bij je privédoel?` → `Welk tarief werkt bij volle en lagere bezetting?` → `Hoe verbeter je je tarief zonder alleen meer uren te verkopen?` → `Hoe houd je belastinggeld apart van je werkbudget?`

Dutch FAQ: `Moet ik btw meetellen in mijn uurtarief?`; `Hoeveel uren kan ik per jaar factureren?`; `Is een hoger tarief altijd beter?`

English H2 order: `What annual target should sit behind your freelance rate?` → `How can a higher rate protect a smaller client calendar?` → `Which tax deductions change the result at a higher income?` → `Where should you keep tax cash between invoices?` → `Who needs a calculation beyond this sole-trader estimate?`

English FAQ: `Should I quote a Dutch client a rate including VAT?`; `What happens if I miss my billable-hours target?`; `Can an hourly-rate calculator tell me what clients will pay?`

### voorlopige-aanslag

Dutch H2 order: `Waarom wil je een voorlopige aanslag vóór je aangifte?` → `Welke jaarcijfers vul je in bij Mijn Belastingdienst?` → `Hoe maak je een controleerbare winstschatting?` → `Wanneer betaal je een voorlopige aanslag in termijnen?` → `Wat gebeurt er met belastingrente en de definitieve aanslag?`

Dutch FAQ: `Moet ik als zzp'er een voorlopige aanslag aanvragen?`; `Kan ik een voorlopige aanslag nog wijzigen?`; `Is een voorlopige aanslag de definitieve belasting?`

English H2 order: `When should an expat freelancer request a provisional assessment?` → `How do the annual tax and Zvw figures become payment dates?` → `What should you change after a contract or cost shift?` → `Why can tax interest matter before the final assessment?` → `How can you check a provisional assessment before submitting it?`

English FAQ: `Can I request a provisional assessment after I have started freelancing?`; `Does a provisional assessment include VAT?`; `What if the final assessment is lower than my advance payments?`

### aov-pension

Dutch H2 order: `Wanneer is een AOV-premie persoonlijke aftrek?` → `Hoe bepaal je je jaarruimte vóór je stort?` → `Hoeveel belasting en cash verschillen met AOV en lijfrente?` → `Waarom blijft de Zvw gelijk na een AOV-premie?` → `Welke keuze maak je los van belastingaftrek?`

Dutch FAQ: `Is mijn AOV-premie een zakelijke kostenpost?`; `Verlagen AOV en lijfrente mijn Zvw-bijdrage?`; `Mag ik elke pensioenstorting aftrekken?`

English H2 order: `What does an AOV and pension payment change in a worked tax calculation?` → `Can a lijfrente deposit be deducted without checking jaarruimte?` → `Why is Zvw unchanged by personal deductions?` → `How does the top-bracket deduction adjustment affect a freelancer?` → `Which AOV and pension product details matter after tax?`

English FAQ: `Will an AOV benefit be taxed if I claim it?`; `What records should I keep for a lijfrente deduction?`; `Does a pension contribution reduce a sole trader's business profit?`

## Fix round 1 — files and changes

- `content/nl/uurtarief-bepalen.html` — added a lower-utilisation, higher-rate comparison for both years; printed zelfstandigenaftrek, MKB-winstvrijstelling and tariefsaanpassing; converted all H2s to Dutch search questions.
- `content/en/set-freelance-hourly-rate.html` — independently rewrote the English outline and FAQ; added two complete rate/hour scenarios for 2026 and 2027, the missing deduction chain and tariefsaanpassing explanation.
- `content/nl/voorlopige-aanslag-zzp.html` — printed the deduction chain and annual net cash; replaced the hand-derived monthly planning instruction with annual engine values and the assessment's remaining-month schedule.
- `content/en/provisional-tax-assessment.html` — independently rewrote the English outline and FAQ; corrected English number separators; used annual engine outputs only for payment planning.
- `content/nl/aov-en-pensioen.html` — printed baseline and protected Zvw, tax and net cash; explained cash reduction separately from tax saving, the deduction chain, and tariefsaanpassing.
- `content/en/aov-and-pension.html` — independently rewrote the English outline and FAQ; corrected English number separators; added the complete baseline/protected comparison, deduction chain and tariefsaanpassing explanation.
- `task-7-report.md` — added this fix-round evidence.

All six guides now explain the 2027 difference as the combination of lower zelfstandigenaftrek, higher Zvw rate, and provisional 2027 brackets/credits where applicable.

## Fix round 1 — engine figures checked

I ran `calculateZZPTax` directly for every placeholder scenario. The ordered fields were `grossRevenue, profitBeforeDeductions, zelfstandigenaftrek, mkbWinstvrijstelling, taxableProfit, taxableIncomeBox1, tariefsaanpassing, finalBox1Tax, zvwContribution, netAnnual`.

- Mila (NL hourly), 2026: `113280, 99880, 1200, 12532, 86148, 77148, 1487, 27527, 3851, 59501`; 2027: `113280, 99880, 900, 12570, 86410, 77410, 1155, 27362, 4144, 59375`. Her lower-hours/higher-rate alternative gives `59674` (2026) and `59548` (2027) net annual cash.
- Jon (EN hourly), 2026: `118720, 102920, 1200, 12918, 88802, 78602, 1686, 28573, 3851, 60296`; 2027: `118720, 102920, 900, 12957, 89063, 78863, 1366, 28416, 4144, 60160`. His lower-hours/higher-rate alternative gives net annual cash of `59870` (2026) and `59745` (2027).
- Daan (NL provisional assessment), 2026: `86000, 69300, 1200, 8649, 59451, 52151, 0, 13062, 2883, 46055`; 2027: `86000, 69300, 900, 8687, 59713, 52413, 0, 13128, 2998, 45875`.
- Amira (EN provisional assessment), 2026: `94500, 75600, 1200, 9449, 64951, 56551, 0, 15406, 3150, 48644`; 2027: `94500, 75600, 900, 9487, 65213, 56813, 0, 15490, 3274, 48437`.
- Eva (NL AOV/pension), baseline 2026: `99540, 86940, 1200, 10889, 74851, 74851, 1017, 25205, 3630, 58105`; protected 2026: `99540, 86940, 1200, 10889, 74851, 66851, 61, 20733, 3630, 54577`.
- Grace (EN AOV/pension), baseline 2026: `99180, 85080, 1200, 10653, 73227, 73227, 794, 24148, 3552, 57380`; protected 2026: `99180, 85080, 1200, 10653, 73227, 64127, 0, 19353, 3552, 53075`; protected 2027: `99180, 85080, 900, 10691, 73489, 64389, 0, 19467, 3689, 52823`.

## Fix round 1 — word counts

- NL hourly rate: 984
- EN hourly rate: 770
- NL provisional assessment: 795
- EN provisional assessment: 707
- NL AOV and pension: 770
- EN AOV and pension: 710

## Fix round 1 — official URL recheck

All canonical, query-free URLs below returned HTTP 200 via `curl -L` on 2026-12-05:

- `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/btw/btw_berekenen_aan_uw_klanten/btw_berekenen/btw_tarief/`
- `https://www.belastingdienst.nl/wps/wcm/connect/nl/startende-ondernemer/content/startende-ondernemer-is-het-verstandig-een-voorlopige-aanslag-inkomstenbelasting-aan-te-vragen`
- `https://www.belastingdienst.nl/wps/wcm/connect/nl/voorlopige-aanslag/content/hoe-kan-ik-mijn-voorlopige-aanslag-wijzigen`
- `https://www.belastingdienst.nl/wps/wcm/connect/nl/voorlopige-aanslag/content/tot-wanneer-voorlopige-aanslag-aanvragen-wijzigen`
- `https://www.belastingdienst.nl/wps/wcm/connect/nl/betalenenontvangen/content/wanneer-moet-ik-betalen`
- `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/standaard_functies/prive/contact/rechten_en_plichten_bij_de_belastingdienst/belastingrente/belastingrente_betalen_bij_inkomstenbelasting`
- `https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/hulpmiddel-lijfrentepremie-2016-en-daarna`
- `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/inkomstenbelasting_voor_ondernemers/arbeidsongeschiktheidsverzekering-voor-ondernemers`

## Fix round 1 — verification commands and output

- Covering content test: `npm test -- --test-name-pattern='content'` — exit 0; 91 passing, 0 failing.
- Final test: `npm test` — exit 0; 91 passing, 0 failing.
- Final build: `node build.js` — exit 0; `Built 22 pages into dist/`. Existing expected warnings remain: empty contact email and missing about/disclosure/privacy fragments.
- `git diff --check` — exit 0.

## Fix round 1 — concerns

None. The 2027 figures remain explicitly identified as provisional where the engine marks the underlying brackets or credits as provisional.

## Fix round 2 — changes

- `content/nl/aov-en-pensioen.html` — moved Eva's complete baseline, AOV/lijfrente and 2027 comparison under the worked-comparison heading; placed the Zvw explanation under its own heading; added `{{calc}}` values for the tariefsaanpassing before and after the personal deductions.
- `content/nl/uurtarief-bepalen.html` — removed the repeated prose-only lower/higher utilisation alternatives, which the preceding quantified comparison already covers.

## Fix round 2 — verification

- `node --test tests/content.test.js` — exit 0; content-test count: 4 passing, 0 failing.
- `npm test` — exit 0; full-suite count: 91 passing, 0 failing.
- `node build.js` — exit 0; `Built 22 pages into dist/`. Existing warnings remain for an empty contact email and absent about/disclosure/privacy fragments.
- `git diff --check` — exit 0.

## Fix round 2 — concerns

None.
