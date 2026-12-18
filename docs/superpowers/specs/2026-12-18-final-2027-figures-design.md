# Final 2027 tax figures

Status: approved by the user in chat, 2026-12-18
Date: 2026-12-18

## Request

- 2026-12-18 (my question: "Should I start the 2027 tax-figure update now?" … then the short design: add the official 2027 arbeidskorting table, mark every 2027 figure final, Codex rewrites the provisional sentences on the guide pages, tester/reviewer/product check, merge and deploy): "yes"
- 2026-12-18: "yes update for 2027"

## Intent

The Eerste Kamer adopted the Belastingplan 2027 on 2026-12-15. Belastingdienst.nl now publishes the 2027 tables. The site still calls 2027 "provisional" and uses the 2026 arbeidskorting for 2027, so 2027 net income is too low by up to about €249. Readers who plan 2027 need correct, final numbers, and the site loses trust if it says "the Eerste Kamer still has to vote" after the vote.

## Facts (checked 2026-12-18, primary sources)

| Key | 2027 | Status | Source |
|---|---|---|---|
| b1Limit / r1 | 39337 / 35.84% (8.19% + 27.65%) | final | Belastingdienst box 1 page |
| b2Limit / r2 | 80819 / 38.02% | final | Belastingdienst box 1 page |
| r3 | 49.50% | final | Belastingdienst box 1 page |
| tariefsaanpassingRate | 11.48% | final | Belastingdienst afbouw page ("percentage van de tariefsaanpassing in 2027 is 11,48%") |
| maxAlgemeneHeffingskorting / ahkThreshold / ahkRate | 3164 / 30910 / 6.340% | final | tabel-algemene-heffingskorting-2027 |
| startersaftrek | 10 | final (law as adopted, art. I G; Staatsblad pending) | eerstekamer.nl 37022 + amended bill |
| zelfstandigenaftrek / mkbRate | 900 / 12.7% | final (unchanged) | already marked final in the engine |
| zvwRate / zvwCap | 5.02% / 82543 | final (unchanged) | Staatscourant 2026, 39593 |
| arbeidskorting | new table, below | final | tabel-arbeidskorting-2027 |
| AOW-age first band (guide text only, not an engine key) | 17.94% to €39,337 (born from 1-1-1946); 17.94% to €41,763 (born before 1946) | published | Belastingdienst box 1 page |

Arbeidskorting 2027 (arbeidsinkomen = ai), from https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2027 :

- ai ≤ 12438: 8.273% × ai
- 12438 < ai ≤ 26865: 1029 + 30.297% × (ai − 12438)
- 26865 < ai ≤ 47784: 5400 + 1.869% × (ai − 26865)
- 47784 < ai ≤ 136740: max(0, 5791 − 6.510% × (ai − 47784))
- ai > 136740: 0

Other source URLs:
- Box 1: https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
- Afbouw: https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/afbouw-tarief-aftrekposten-bij-hoog-inkomen
- AHK 2027: https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2027
- Adoption: https://www.eerstekamer.nl/wetsvoorstel/37022_belastingplan_2027

Not yet published: the Staatsblad text and the Bijstellingsregeling 2027. Neither is expected to change these values. A re-check after they appear is an owner/manager follow-up, not part of this branch.

## Goals

1. The engine uses the official 2027 arbeidskorting table and marks every 2027 key final (`provisionalKeys: []`).
2. The site no longer says 2027 is provisional, or that the Eerste Kamer still has to vote, in any guide, UI text or README.
3. Guide text says the Belastingplan 2027 was adopted on 15 December 2026, where it now explains the provisional status.

## Non-goals

- 2028 figures. Other content changes. New pages. Changes to 2025 or 2026 values.
- Removing the provisional mechanism. It stays for a future year (build marking, `provisionalNote`, `provisionalKeys`).

## Anti-goals

- A hand-typed engine number in a guide (existing test forbids it).
- A claim that the Staatsblad or the Bijstellingsregeling is published.

## Approach

One sensible way, approved by the user: update the data in `js/tax-engine.js` and let the build and the calculator remove the "(voorlopig)" marks on their own; then rewrite the hand-written provisional sentences. Rejected: keeping the 2026 arbeidskorting with a "provisional" label (now wrong), and deleting the provisional mechanism (needed again for 2028).

## Design

- `js/tax-engine.js`: add `calculateArbeidskorting2027(income)` with the table above, same shape as the 2026 function. 2027 config uses it. `provisionalKeys: []`. Every `// provisional` comment becomes `// final:` with the Belastingdienst URL. The header comment's 2027 table shows `final` and the checked date 2026-12-18, and says the Staatsblad and Bijstellingsregeling are still to come.
- Tests: the 2027 engine tests assert the new table (bracket edges, max 5791 at 47784, 0 from 136741) and `provisionalKeys` is empty. The build tests that prove the "(provisional)/(voorlopig)" marking keep working by marking a key provisional in the test itself (a fixture or a temporary change to the config inside the test), not through the real 2027 config. The app test checks that the provisional note is hidden for 2027 and still shows when a year has a provisional key.
- `js/i18n.js`: `provisionalNote` becomes year-neutral (no "2027", no arbeidskorting sentence), so it is right when a future year uses it. `footerDisclaimer` says the 2027 figures follow the Belastingplan 2027 as adopted on 15 December 2026 and the Belastingdienst 2027 tables. Builder's call on exact wording; the app test on these strings changes to match.
- `README.md`: 2027 column and notes say final, checked 2026-12-18; remove the "provisional" footnote, or say no 2027 figure is provisional.
- `site.json` (calculator meta description "provisional 2027") and the fallback text of `#provisionalNote` in `templates/calculator.html`: same treatment as the UI strings (year-neutral note; description without "provisional").
- `tests/content.test.js`: the tests that require the old status text ("Eerste Kamer … not yet voted / nog … goedkeuren", the heading "What remains provisional for 2027?", "disclose every provisional input", mkb `lastChecked` 2026-12-17) change to require the new status: the plan was adopted on 15 December 2026, and the zzp-2027 guides still name algemene heffingskorting, arbeidskorting and tariefsaanpassing. Section-order checks follow the new headings.
- About pages (`en/about`, `nl/over`): the section on provisional 2027 values becomes year-neutral: when a year's tax plan is not final, the site marks those amounts "voorlopig/provisional"; for 2027 all figures are final since 15 December 2026.
- AOW-age guides: keep 17.94% (now published for 2027, see Facts) and drop "provisional".
- Content (`content/en`, `content/nl`, Codex writes it, human-friendly, not AI-sounding): every sentence that says 2027 is provisional, not final, or awaits the Eerste Kamer is rewritten to say the plan was adopted on 15 December 2026. `nl/zzp-2027` and `en/zzp-2027` drop the "2026 arbeidskorting table carried" text. No new hand-typed engine values. `lastChecked` becomes `2026-12-18` on every guide whose text changes in this branch.

## Left to the builder

Exact wording of the rewritten sentences and UI strings; how the build test marks a key provisional.

## PM check

- PM-1 MISSING: content tests require the old status text — Ruling: fix — Task 2 rewrites those assertions.
- PM-2 MISSING: site.json says "provisional 2027" — Ruling: fix — added to Design and Task 1.
- PM-3 MISSING: template fallback note says "Provisional 2027" — Ruling: fix — added to Design and Task 1.
- PM-4 MISSING: AC-4/AC-5 greps miss real phrasings — Ruling: fix — broader patterns, plus the reviewer reads every hit of a wide grep.
- PM-5 GUESS: AOW-age 17.94% status — Ruling: fix — checked 2026-12-18 on the Belastingdienst box 1 page; added to Facts.
- PM-6 GUESS: about-page section — Ruling: fix — make it year-neutral plus one line that 2027 is final.
- PM-7 MISSING: no deploy criterion — Ruling: fix — AC-8 added.
Rounds: 1 (agy-reviewer invalid run, then claude-reviewer)

## Done when

- AC-1: `TAX_CONFIG[2027].calculateArbeidskorting` matches the 2027 table: 0 → 0, 12438 → 1029 (±1), 26865 → 5400 (±1), 47784 → 5791 (±1), 136741 → 0. Check: `npm test` (tax-engine 2027 test)
- AC-2: `TAX_CONFIG[2027].provisionalKeys` is `[]`, and every other 2027 value is unchanged. Check: `npm test`
- AC-3: the build still marks a value "(provisional)/(voorlopig)" when its key is provisional. Check: `npm test` (build marking test)
- AC-4: the built site has no "(voorlopig)" or "(provisional)" suffix and no sentence saying the Eerste Kamer has not voted or must still approve. Check: `node build.js && ! grep -rliE "\(voorlopig\)|\(provisional\)|not yet voted|has not voted|had not yet voted|awaits the Eerste Kamer|nog (niet )?(door|bij) de Eerste Kamer|Eerste Kamer[^.]{0,40}(nog|moet|still|has to)|provisional 2027|voorlopige cijfers voor 2027|2026 table|tabel van 2026" dist`
- AC-5: no content or UI text calls 2027 figures provisional, not final, or carried from 2026. Check: the Task 2 content test passes, and the reviewer reads every hit of `grep -rniE "voorlopig|provisional|niet definitief|not final|Eerste Kamer|carried|overgenomen" content js/i18n.js README.md site.json templates` and confirms each is about the "voorlopige aanslag" tax term, the year-neutral mechanism, or the adoption on 15 December 2026
- AC-6: every guide whose text changed has `lastChecked` 2026-12-18. Check: reviewer on `git diff main --stat`
- AC-8: after the merge to main, the "Build and deploy site" workflow run for that commit succeeds. Check: `gh run list --branch main --limit 1`
- AC-7: the live calculator for 2027 shows no provisional note and a higher net income than before for a typical profit. Check: owner
