# Task 5 report — content test and first guides

Status: DONE

## Delivered files

- `tests/content.test.js` — validates every production fragment's required meta, banned phrases, per-language unique pair IDs, and guide requirements: word count, check date, official source, calculator link, 2026/2027 engine placeholders, and paragraph count.
- `content/en/net-income.html` — 767 body words.
- `content/nl/netto-inkomen.html` — 796 body words.
- `content/en/zelfstandigenaftrek.html` — 710 body words.
- `content/nl/zelfstandigenaftrek.html` — 813 body words.
- `content/en/mkb-winstvrijstelling.html` — 767 body words.
- `content/nl/mkb-winstvrijstelling.html` — 816 body words.

All six guides use native-language search metadata, an official Belastingdienst source, a prefilled calculator link, 2026 and 2027 engine placeholders, and a plain belastingadviseur referral where personal facts matter. They contain no partner markers.

## Verification

- `npm test` — passed: 89 tests, 0 failures.
- `node build.js` — passed: built 10 pages into `dist/`.
- `git diff --check` — passed with no whitespace errors.
- Regression check: temporarily replaced every `year=2027` placeholder in `content/en/net-income.html` with a hand-typed number. `npm test` failed exactly as intended with `guide needs a 2027 placeholder`; the placeholders were restored before final verification.

## Build warnings

The build reports pre-existing expected content-stage warnings: `contactEmail` is empty and `about`, `disclosure`, and `privacy` pages have not been added yet. These are scheduled for later content tasks and do not affect this task's output.

## Fix round 1 — 2026-12-05

### Changes by finding

- Replaced the two dead Belastingdienst URLs in both language versions of the zelfstandigenaftrek and MKB guides with the reviewer-supplied live URLs.
- Added `aov=0` and `pension=0` to every affected prefilled calculator URL. The content test now parses anchors, validates an official link from its hostname, and requires every calculator hash to include `year`, `aov`, `pension`, and either `rate` plus `hours` or `mode=annual` plus `rev`.
- Added the urencriterium's second condition and the five-year starter exception to the zelfstandigenaftrek body and FAQ, with the official urencriterium link.
- Explained in both MKB guides that the exemption makes a tax loss smaller (a disadvantage), and that the calculator clamps profit at zero and cannot calculate a loss.
- Expanded the net-income worked examples with revenue, profit, ondernemersaftrek, MKB exemption, Box 1 tax and Zvw fields for both years; they now state plainly that net income is after AOV and pension. Added tariefsaanpassing explanations for the high-profit developer example. The zelfstandigenaftrek guides now make the with/without comparison explicit and explain why the high-income effect is limited.
- Replaced reader-facing references to site configuration with legal status, including that the Belastingplan 2027 is still before the Eerste Kamer.
- Replaced repeated bookkeeping-padding endings with calculation order, loss treatment, and tariefsaanpassing guidance.
- Rewrote the flagged Dutch passages natively, including the urencriterium checkbox wording and the startersaftrek FAQ; removed the invented first-person claim; and clarified that AOV and lijfrente/pension are Box 1 deductions that do not reduce the Zvw base.

### Official URL fetches

All official URLs used in the six guides were fetched with `curl -L -sS -o /dev/null -w '%{http_code}'`:

- `200` — `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/inkomstenbelasting_voor_ondernemers/mkb_winstvrijstelling`
- `200` — `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/inkomstenbelasting_voor_ondernemers/voorwaarden_urencriterium`
- `200` — `https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/wanneer_bent_u_ondernemer_voor_de_inkomstenbelasting/wanneer_bent_u_ondernemer_voor_de_inkomstenbelasting`
- `200` — `https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen`

### New body word counts

- `content/en/net-income.html`: 936
- `content/nl/netto-inkomen.html`: 966
- `content/en/zelfstandigenaftrek.html`: 787
- `content/nl/zelfstandigenaftrek.html`: 890
- `content/en/mkb-winstvrijstelling.html`: 854
- `content/nl/mkb-winstvrijstelling.html`: 852

### Covering tests and output

`node --test tests/content.test.js`

```
✔ content fragments in en follow the content contract
✔ content fragments in nl follow the content contract
ℹ tests 2
ℹ pass 2
ℹ fail 0
```

`git diff --check && npm test && node build.js`

```
✔ git diff --check
ℹ tests 89
ℹ pass 89
ℹ fail 0
Built 10 pages into dist/
```

The build retained its expected pre-existing warnings for the empty contact email and the later-task about, disclosure, and privacy pages.

## Fix round 2 — 2026-12-05

### Changes by finding

- **C3 — starter exception:** Corrected both zelfstandigenaftrek guides and their FAQ metadata. The second urencriterium condition now falls away when someone was not an entrepreneur in at least one of the five preceding calendar years; the 1,225-hour condition remains. I checked this against the official Belastingdienst urencriterium page, which states this rule explicitly.
- **I2 — value of zelfstandigenaftrek:** The 2026 developer comparison now explicitly presents the two calculator outputs as the tax effect of qualifying and explains that the effect is much smaller than the deduction's face value.
- **New — tariefsaanpassing attribution:** Added the with- and without-urencriterium tariefsaanpassing calculator outputs. The text now explains that the MKB exemption causes most of the adjustment even without the urencriterium, and that only the difference between the two adjustments is associated with zelfstandigenaftrek.
- **I4 — padding:** Replaced the generic zelfstandigenaftrek endings with practical guidance for a mid-year start: the threshold is not prorated, time should be logged from the first week, and the tax reserve should be revised when the threshold will not be met. Removed the repetitive Dutch net-income closing and the repeated MKB closing comparisons, leaving the concrete pre-filing checks.
- **I5 — Dutch originality:** Rewrote the Dutch MKB opening and closing section from the calculation facts, with a Dutch work flow: prepare a profit-and-loss statement excluding VAT, assess entrepreneur status and profit, then document the inputs behind the return.
- **New — muddy MKB sentence:** Replaced the unclear English and Dutch sentences about an "automatic" exemption with clear wording: the return can apply the exemption, but the entrepreneur assessment, income and cost records still need support.
- **Minor net-income fixes:** The 2027 working is split into readable paragraphs and says once that all listed 2027 figures are provisional. The Dutch 2026 MKB line now says the exemption is brought into account ("in mindering gebracht") rather than using the awkward "daarna volgt" construction.

### Figures checked

I ran the engine directly with `calculateZZPTax` for the specified 2026 developer inputs: tax year 2026, hourly rate 85, 1,400 billable hours, 12,000 operating expenses, no AOV or pension, no startersaftrek. With `hasUrencriterium: true`, it returned net annual income 67,436.35636, tariefsaanpassing 1,747.61004, zelfstandigenaftrek 1,200 and MKB exemption 13,436.6. With `hasUrencriterium: false`, it returned 67,042.8778, tariefsaanpassing 1,622.5266, zelfstandigenaftrek 0 and MKB exemption 13,589. The guide placeholders render those figures to whole euros, confirming the 393 net difference and 125 adjustment difference without hand-typed engine figures in the guides.

### New body word counts

- `content/en/net-income.html`: 944
- `content/nl/netto-inkomen.html`: 836
- `content/en/zelfstandigenaftrek.html`: 859
- `content/nl/zelfstandigenaftrek.html`: 808
- `content/en/mkb-winstvrijstelling.html`: 813
- `content/nl/mkb-winstvrijstelling.html`: 806

### Covering tests and output

`node --test tests/content.test.js`

```
✔ content fragments in en follow the content contract
✔ content fragments in nl follow the content contract
ℹ tests 2
ℹ pass 2
ℹ fail 0
```

`npm test && node build.js`

```
ℹ tests 89
ℹ pass 89
ℹ fail 0
Built 10 pages into dist/
```

The build kept its expected pre-existing warnings: the contact email is empty, and the later-task about, disclosure and privacy pages are not yet present.

## Fix round 3 — 2026-12-05

### Changes by finding

- **I4 — MKB repetition:** Replaced the repeated English MKB summary/checklist with a new, practical section on moving from a sole trader to a BV. Reworked the equivalent Dutch closing into an independently written loss-year explanation and a BV-transition section, removing the repeated VAT, entrepreneur-status and calculation-order material.
- **I5 — Dutch originality:** Rewrote the opening of the Dutch zelfstandigenaftrek guide around the practical purpose of a contemporaneous hours log and the effect on a private buffer. The Dutch MKB loss/BV section now has its own structure and phrasing rather than tracking the English guide sentence by sentence.
- **Minor causation:** Replaced the ambiguous English zelfstandigenaftrek explanation. It now states that the deduction lowers the profit used for the MKB exemption, thereby reducing that exemption, while tariefsaanpassing limits the value of both deductions in the top bracket.

### New body word counts

- `content/en/net-income.html`: 944
- `content/nl/netto-inkomen.html`: 836
- `content/en/zelfstandigenaftrek.html`: 871
- `content/nl/zelfstandigenaftrek.html`: 830
- `content/en/mkb-winstvrijstelling.html`: 762
- `content/nl/mkb-winstvrijstelling.html`: 723

### Covering tests and output

`node --test tests/content.test.js`

```
✔ content fragments in en follow the content contract (4.377167ms)
✔ content fragments in nl follow the content contract (1.557541ms)
ℹ tests 2
ℹ pass 2
ℹ fail 0
```

`npm test`

```
ℹ tests 89
ℹ pass 89
ℹ fail 0
ℹ duration_ms 551.587208
```

`node build.js`

```
warning: site.json contactEmail is empty: contact lines and blocks are left out
warning: site.json nav: no page with pairId "about" yet (link left out)
warning: site.json nav: no page with pairId "disclosure" yet (link left out)
warning: site.json nav: no page with pairId "privacy" yet (link left out)
Built 10 pages into dist/
```

`git diff --check` also passed with no whitespace errors. The build warnings are expected pre-existing content-stage warnings for later tasks.

## Fix round 4 — 2026-12-05

### Changes by finding

- **I5 — native Dutch MKB guide:** Rewrote content/nl/mkb-winstvrijstelling.html from a Dutch outline instead of the English guide's sentence order. The new order is: what the percentage applies to; a full Dutch worked example; the below-1,225-hour case; the income-tax-entrepreneur condition; and loss/BV edge cases. The lead example is now Noor, an interieurontwerper, rather than the English developer.
- Kept every existing 2026/2027 cfg and calc placeholder and the full prefilled calculator hash. The worked example now visibly follows omzet → costs → profit → zelfstandigenaftrek → MKB exemption → taxable profit → income tax/Zvw → net income. It also retains the top-bracket tariefsaanpassing, provisional-2027, loss-year, and BV limitations.
- **Zelfstandigenaftrek causation:** Replaced the ambiguous Dutch sentence with an explicit causal chain: zelfstandigenaftrek lowers the profit used for the MKB exemption, so that exemption is smaller too; in the top bracket tariefsaanpassing limits the value of both deductions.

### New body word count

- content/nl/mkb-winstvrijstelling.html: 744 words

### Official URL fetches

Fetched with curl -L -sS -o /dev/null -w '%{http_code} %{url_effective}':

- 200 — https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/inkomstenbelasting_voor_ondernemers/mkb_winstvrijstelling
- 200 — https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/wanneer_bent_u_ondernemer_voor_de_inkomstenbelasting/wanneer_bent_u_ondernemer_voor_de_inkomstenbelasting
- 200 — https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/inkomstenbelasting_voor_ondernemers/voorwaarden_urencriterium

### Covering tests and output

node --test tests/content.test.js

~~~
ℹ tests 2
ℹ pass 2
ℹ fail 0
~~~

npm test

~~~
ℹ tests 89
ℹ pass 89
ℹ fail 0
~~~

node build.js

~~~
Built 10 pages into dist/
~~~

The build also printed the expected pre-existing warnings for an empty contact email and the later-task about, disclosure, and privacy pages.

## Fix round 5 — 2026-12-05

### Changes

- Replaced the hard-typed rate in the MKB guide heading with “Waarover bereken je de mkb-winstvrijstelling?”, so the heading cannot diverge from the rendered engine rate.
- Clarified that both 2027 example figures are provisional because the Belastingplan 2027 is still before the Eerste Kamer, while the MKB percentage itself is fixed.
- The guide body is 745 words.

### Verification

`node --test tests/content.test.js` — 2 passed, 0 failed.

`npm test` — 89 passed, 0 failed.

`node build.js` — built 10 pages into `dist/`; only the expected existing warnings appeared for the empty contact email and later-task about, disclosure, and privacy pages.
