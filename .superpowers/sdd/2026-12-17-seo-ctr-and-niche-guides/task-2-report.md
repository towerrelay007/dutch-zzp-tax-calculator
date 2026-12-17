# Task 2 report: Mkb-winstvrijstelling percentage per year

## Delivered

- Added the AC-2 regression test in `tests/content.test.js`.
- Added a 2019–2027 percentage table to both MKB guides and retained every existing worked example.
- Set `meta.lastChecked` to `2026-12-17` in both guides without changing their title or description.
- Used `{{cfg year=<year> key=mkbRate}}` exactly for 2025, 2026 and 2027. The 2027 cells say voorlopig/provisional.

## Values and official sources

| Year | Percentage | Official source used |
| --- | --- | --- |
| 2019 | 14.0% | https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2019/ondernemersaftrek_en_investeringsaftrek |
| 2020 | 14.0% | https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2020/ondernemersaftrek_en_investeringsaftrek |
| 2021 | 14.0% | https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2021/ondernemersaftrek_en_investeringsaftrek |
| 2022 | 14.0% | https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2022/ondernemersaftrek_en_investeringsaftrek |
| 2023 | 14.0% | https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2023/ondernemersaftrek_en_investeringsaftrek |
| 2024 | 13.31% | https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/verandering_inkomstenbelasting_vorige_jaren/veranderingen-inkomstenbelasting-2024/mkb-winstvrijstelling-2024 |
| 2025 | engine `{{cfg year=2025 key=mkbRate}}` (12.7%) | https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/verandering_inkomstenbelasting_vorige_jaren/veranderingen-inkomstenbelasting-2025/mkb-winstvrijstelling-2025 |
| 2026 | engine `{{cfg year=2026 key=mkbRate}}` (12.7%) | https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/veranderingen-inkomstenbelasting-2026/mkb-winstvrijstelling-2026 |
| 2027 | engine `{{cfg year=2027 key=mkbRate}}` (12.7%; provisional) | https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2027/ondernemersaftrek_en_investeringsaftrek |

Every official link has no query string and is linked from both guide pages.

## Test output summary

- Expected red phase: `npm test` had 111 passing tests and 1 failure: `mkb percentage table (AC-2)` because the table did not yet exist.
- Final verification: `npm test` passed: 112 tests, 112 passed, 0 failed (duration 851.9 ms).
- `git diff --check` passed.

## Fix round 1

- Replaced the implementation-focused source wording with: “De percentages voor 2019 tot en met 2024 komen uit de aangifte-informatie van de Belastingdienst …” and “The rates for 2019 through 2024 come from the Tax Administration’s return guidance …”.
- Made the 2027 explanation consistent: “Het MKB-percentage van 2027 is al in de wet opgenomen, maar de berekening voor dat jaar blijft voorlopig zolang het Belastingplan 2027 nog niet is aangenomen.” / “The 2027 MKB rate is already set out in law, but the calculation for that year remains provisional until the Belastingplan 2027 has passed.”
- Command: `npm test`
- Output summary: 112 tests passed, 0 failed (duration 984.7 ms).

## Fix round 2

- Changed the Dutch sentence to “De berekening voor 2027 behandelen we als voorlopig.” and the English sentence to “We treat the 2027 calculation as provisional.” The 2027 table row remains marked voorlopig/provisional.
- Command: `npm test`
- Output summary: 112 tests passed, 0 failed (duration 997.7 ms).
