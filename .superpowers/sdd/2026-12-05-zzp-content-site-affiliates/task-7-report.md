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
