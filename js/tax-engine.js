/**
 * Pure mathematical Dutch ZZP tax calculator engine for years 2025, 2026 and 2027.
 * Implements Box 1 brackets, general tax credit (Algemene heffingskorting),
 * labor credit (Arbeidskorting), entrepreneurial deductions (Zelfstandigenaftrek & Startersaftrek),
 * MKB-winstvrijstelling, tariefsaanpassing, and Zvw healthcare contribution.
 *
 * VERIFIED AGAINST OFFICIAL SOURCES on 2026-12-18 (values for people below AOW age).
 *
 * Key                         2025          2026          Source
 * b1Limit / r1                38441 35.82%  38883 35.75%  [BOX1]
 * b2Limit / r2                76817 37.48%  78426 37.56%  [BOX1]
 * r3                          49.50%        49.50%        [BOX1]
 * mkbRate                     12.7%         12.7%         [MKB25] [MKB26]
 * zelfstandigenaftrek         2470          1200          [ZA25] [ZA26]
 * startersaftrek              2123          2123          [ZA25] [SA26]
 * zvwRate                     5.26% (fix)   4.85%         [ZVW]
 * zvwCap                      75864 (fix)   79409         [ZVW]
 * maxAlgemeneHeffingskorting  3068          3115          [AHK25] [AHK26]
 * ahkThreshold                28406         29736         [AHK25] [AHK26]
 * ahkRate                     6.337%        6.398%        [AHK25] [AHK26]
 * arbeidskorting brackets     fixed (were 2024 values)    [AK25] [AK26]
 * tariefsaanpassingRate       12.02%        11.94%        [TA] [IB210]
 *
 * TAX YEAR 2027 (checked 2026-12-18). The Eerste Kamer adopted the Belastingplan 2027 on
 * 2026-12-15 and the Belastingdienst publishes the 2027 tables. Every 2027 figure is final, so
 * TAX_CONFIG[2027].provisionalKeys is empty. The Staatsblad text and the Bijstellingsregeling 2027
 * are not published yet. Re-check the 2027 figures after they appear.
 *
 * Key                         2027          Status       Source
 * b1Limit / r1                39337 35.84%  final        [BOX1] (8.19% tax + 27.65% premiums)
 * b2Limit / r2                80819 38.02%  final        [BOX1]
 * r3                          49.50%        final        [BOX1]
 * mkbRate                     12.7%         final        [BP27MVT] table 1 (unchanged)
 * zelfstandigenaftrek         900           final        [BP27MVT] table 1 (set by earlier law)
 * startersaftrek              10            final        [BP27EK37022] (law as adopted, art. I G; Staatsblad pending)
 * zvwRate                     5.02%         final        [ZVW27]
 * zvwCap                      82543         final        [ZVW27]
 * maxAlgemeneHeffingskorting  3164          final        [AHK27]
 * ahkThreshold                30910         final        [AHK27]
 * ahkRate                     6.340%        final        [AHK27]
 * arbeidskorting brackets     2027 table    final        [AK27]: 8.273% to 12438; 1029 + 30.297% to 26865;
 *                                                        5400 + 1.869% to 47784; max 5791 - 6.510% to 136740
 * tariefsaanpassingRate       11.48%        final        [TA] ("percentage van de tariefsaanpassing in 2027 is 11,48%")
 *
 * Rules confirmed:
 * (a) AOV premiums are NOT business costs. They are a personal deduction in Box 1
 *     ("uitgave voor andere inkomensvoorzieningen"). [AOV]
 * (b) Zvw bijdrage-inkomen for ondernemers = belastbare winst uit onderneming,
 *     determined under afdeling 3.2 Wet IB 2001 (art. 43 Zvw) = profit after ondernemersaftrek
 *     and MKB-winstvrijstelling. Uitgaven voor inkomensvoorzieningen (AOV, lijfrente) are
 *     afdeling 3.7 deductions from Box 1 income, so they do NOT lower the Zvw base. [ZVWLAW]
 * (c) Arbeidskorting base (arbeidsinkomen) = "winst uit onderneming vóór ondernemersaftrek en
 *     mkb-winstvrijstelling". [AKBASE]
 *     AHK phase-out base = verzamelinkomen; with only Box 1 income modelled here this is
 *     taxableIncomeBox1 (after AOV and lijfrente). [AHK25] [AHK26]
 * (d) Tariefsaanpassing: if Box 1 income without the listed aftrekposten exceeds the bracket-2
 *     limit, the benefit of zelfstandigenaftrek (incl. startersaftrek) and MKB-winstvrijstelling is
 *     limited to the bracket-2 rate. Extra tax = rate x min(those deductions, Box 1 income +
 *     those deductions - b2Limit). AOV and lijfrente are not on the list. [TA]
 * (e) Zelfstandigenaftrek is capped at profit before ondernemersaftrek, except with startersaftrek
 *     (then a loss can arise and be carried over). This engine models only this year's income,
 *     so it shows the part that can be used this year; tax is the same. [ZA26]
 *
 * [BOX1]  https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
 * [MKB25] https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/verandering_inkomstenbelasting_vorige_jaren/veranderingen-inkomstenbelasting-2025/mkb-winstvrijstelling-2025
 * [MKB26] https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/veranderingen-inkomstenbelasting-2026/mkb-winstvrijstelling-2026
 * [ZA25]  https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2025/ondernemersaftrek_en_investeringsaftrek
 * [ZA26]  https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/veranderingen-inkomstenbelasting-2026/ondernemersaftrek-2026/zelfstandigenaftrek-2026
 * [SA26]  https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2026/ondernemersaftrek_en_investeringsaftrek
 * [ZVW]   https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/werk_en_inkomen/zorgverzekeringswet/veranderingen-bijdrage-zvw/percentages-zvw
 * [ZVWLAW] https://wetten.overheid.nl/BWBR0018450 (art. 43 Zvw); text quoted in Kamerstuk 29763 nr. 3,
 *          the 2004 explanatory memorandum of the Zvw: https://zoek.officielebekendmakingen.nl/kst-29763-3.html
 * [AHK25] https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2025
 * [AHK26] https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2026
 * [AK25]  https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2025
 * [AK26]  https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2026
 * [AHK27] https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2027
 * [AK27]  https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2027
 * [AKBASE] https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/inkomen_uit_werk
 * [TA]    https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/afbouw-tarief-aftrekposten-bij-hoog-inkomen
 * [IB210] art. 2.10 Wet IB 2001: https://wetten.overheid.nl/BWBR0011353
 * [BP27EK37022] Belastingplan 2027, adopted by the Eerste Kamer on 2026-12-15: https://www.eerstekamer.nl/wetsvoorstel/37022_belastingplan_2027
 * [BP27A]  Belastingplan 2027, amended bill, Kamerstuk I 2026/27, 37022, A (2026-11-12):
 *          https://www.eerstekamer.nl/behandeling/20261112/gewijzigd_voorstel_van_wet_2/document3/f=/vn2qnxn9tkum.pdf
 * [BP27MVT] Belastingplan 2027, explanatory memorandum (2026-09-15), IB parameter tables:
 *          https://www.eerstekamer.nl/behandeling/20260915/memorie_van_toelichting_55/document3/f=/vn0zihug3yui.pdf
 * [BP27EK] Kamerstuk I 2026/27, 37022, E, nota n.a.v. het verslag (2026-11-27):
 *          https://www.eerstekamer.nl/behandeling/20261127/nota_naar_aanleiding_van_het_2/document3/f=/vn2zm68kk0zz.pdf
 * [ZVW27]  Staatscourant 2026, 39593 (2026-11-13): https://zoek.officielebekendmakingen.nl/stcrt-2026-39593.html
 * [AOV]   https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/inkomstenbelasting_voor_ondernemers/arbeidsongeschiktheidsverzekering-voor-ondernemers
 */

// https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2026
function calculateArbeidskorting2026(income) {
  if (!(income > 0)) return 0;
  if (income <= 11965) {
    return income * 0.08324;
  } else if (income <= 25845) {
    return 996 + 0.31009 * (income - 11965);
  } else if (income <= 45592) {
    return 5300 + 0.01950 * (income - 25845);
  } else if (income <= 132920) {
    return Math.max(0, 5685 - 0.06510 * (income - 45592));
  }
  return 0;
}

// https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2027
function calculateArbeidskorting2027(income) {
  if (!(income > 0)) return 0;
  if (income <= 12438) {
    return income * 0.08273;
  } else if (income <= 26865) {
    return 1029 + 0.30297 * (income - 12438);
  } else if (income <= 47784) {
    return 5400 + 0.01869 * (income - 26865);
  } else if (income <= 136740) {
    return Math.max(0, 5791 - 0.06510 * (income - 47784));
  }
  return 0;
}

export const SUPPORTED_YEARS = [2025, 2026, 2027];

/** 2026 until 2027-05-01 (local time), then 2027. Checked at run time, so no redeploy is needed. */
export function defaultTaxYear(now = new Date()) {
  return now >= new Date(2027, 4, 1) ? 2027 : 2026;
}

export const TAX_CONFIG = {
  2027: {
    year: 2027,
    b1Limit: 39337, // final: https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    b2Limit: 80819, // final: https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r1: 0.3584, // final: (8.19% tax + 27.65% premiums) https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r2: 0.3802, // final: https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r3: 0.4950, // final: https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    mkbRate: 0.1270, // final: https://www.eerstekamer.nl/behandeling/20260915/memorie_van_toelichting_55/document3/f=/vn0zihug3yui.pdf
    zelfstandigenaftrek: 900, // final: https://www.eerstekamer.nl/behandeling/20260915/memorie_van_toelichting_55/document3/f=/vn0zihug3yui.pdf
    startersaftrek: 10, // final: https://www.eerstekamer.nl/wetsvoorstel/37022_belastingplan_2027
    zvwRate: 0.0502, // final: https://zoek.officielebekendmakingen.nl/stcrt-2026-39593.html
    zvwCap: 82543, // final: https://zoek.officielebekendmakingen.nl/stcrt-2026-39593.html
    maxAlgemeneHeffingskorting: 3164, // final: https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2027
    ahkThreshold: 30910, // final: https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2027
    ahkRate: 0.0634, // final: https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2027
    tariefsaanpassingRate: 0.1148, // final: https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/afbouw-tarief-aftrekposten-bij-hoog-inkomen
    // final: https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2027
    calculateArbeidskorting: calculateArbeidskorting2027,
    provisionalKeys: []
  },
  2026: {
    year: 2026,
    b1Limit: 38883, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    b2Limit: 78426, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r1: 0.3575, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r2: 0.3756, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r3: 0.4950, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    mkbRate: 0.1270, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/veranderingen-inkomstenbelasting-2026/mkb-winstvrijstelling-2026
    zelfstandigenaftrek: 1200, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/veranderingen-inkomstenbelasting-2026/ondernemersaftrek-2026/zelfstandigenaftrek-2026
    startersaftrek: 2123, // https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2026/ondernemersaftrek_en_investeringsaftrek
    zvwRate: 0.0485, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/werk_en_inkomen/zorgverzekeringswet/veranderingen-bijdrage-zvw/percentages-zvw
    zvwCap: 79409, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/werk_en_inkomen/zorgverzekeringswet/veranderingen-bijdrage-zvw/percentages-zvw
    maxAlgemeneHeffingskorting: 3115, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2026
    ahkThreshold: 29736, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2026
    ahkRate: 0.06398, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2026
    tariefsaanpassingRate: 0.1194, // https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/afbouw-tarief-aftrekposten-bij-hoog-inkomen ; art. 2.10 Wet IB 2001 https://wetten.overheid.nl/BWBR0011353
    // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2026
    calculateArbeidskorting: calculateArbeidskorting2026,
    provisionalKeys: []
  },
  2025: {
    year: 2025,
    b1Limit: 38441, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    b2Limit: 76817, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r1: 0.3582, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r2: 0.3748, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    r3: 0.4950, // https://www.belastingdienst.nl/wps/wcm/connect/nl/werk-en-inkomen/content/hoeveel-inkomstenbelasting-betalen
    mkbRate: 0.1270, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/zakelijk/winst/inkomstenbelasting/verandering_inkomstenbelasting_vorige_jaren/veranderingen-inkomstenbelasting-2025/mkb-winstvrijstelling-2025
    zelfstandigenaftrek: 2470, // https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2025/ondernemersaftrek_en_investeringsaftrek
    startersaftrek: 2123, // https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2025/ondernemersaftrek_en_investeringsaftrek
    zvwRate: 0.0526, // https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2025/inkomensafhankelijke_bijdrage_zorgverzekeringswet
    zvwCap: 75864, // https://www.belastingdienst.nl/wps/wcm/connect/fisin/fisin2025/inkomensafhankelijke_bijdrage_zorgverzekeringswet
    maxAlgemeneHeffingskorting: 3068, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2025
    ahkThreshold: 28406, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2025
    ahkRate: 0.06337, // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/algemene_heffingskorting/tabel-algemene-heffingskorting-2025
    tariefsaanpassingRate: 0.1202, // https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/afbouw-tarief-aftrekposten-bij-hoog-inkomen ; art. 2.10 Wet IB 2001 https://wetten.overheid.nl/BWBR0011353
    // https://www.belastingdienst.nl/wps/wcm/connect/bldcontentnl/belastingdienst/prive/inkomstenbelasting/heffingskortingen_boxen_tarieven/heffingskortingen/arbeidskorting/tabel-arbeidskorting-2025
    calculateArbeidskorting: (income) => {
      if (!(income > 0)) return 0;
      if (income <= 12169) {
        return income * 0.08053;
      } else if (income <= 26288) {
        return 980 + 0.30030 * (income - 12169);
      } else if (income <= 43071) {
        return 5220 + 0.02258 * (income - 26288);
      } else if (income <= 129078) {
        return Math.max(0, 5599 - 0.06510 * (income - 43071));
      }
      return 0;
    },
    provisionalKeys: []
  }
};

/**
 * Tariefsaanpassing: limits the benefit of ondernemersaftrek and MKB-winstvrijstelling
 * to the bracket-2 rate for income in the top bracket (art. 2.10 Wet IB 2001).
 * https://wetten.overheid.nl/BWBR0011353
 * https://www.belastingdienst.nl/wps/wcm/connect/nl/aftrek-en-kortingen/content/afbouw-tarief-aftrekposten-bij-hoog-inkomen
 * @param {number} taxableIncome Box 1 income after all deductions.
 * @param {number} restrictedDeductions Zelfstandigenaftrek + startersaftrek + MKB-winstvrijstelling.
 */
export function calculateTariefsaanpassing(taxableIncome, restrictedDeductions, config) {
  const deductions = Math.max(0, restrictedDeductions || 0);
  const income = Math.max(0, taxableIncome || 0);
  const testAmount = income + deductions - config.b2Limit;
  if (deductions <= 0 || testAmount <= 0) return 0;
  return Math.min(deductions, testAmount) * config.tariefsaanpassingRate;
}

/**
 * Calculates Box 1 tax, general tax credit, and labor tax credit.
 * @param {number} taxableIncome Box 1 taxable income (verzamelinkomen here); base for brackets and AHK.
 * @param {number} laborIncome Arbeidsinkomen: profit before ondernemersaftrek and MKB; base for arbeidskorting.
 * @param {object} config TAX_CONFIG entry.
 * @param {number} [restrictedDeductions=0] Deductions subject to the tariefsaanpassing.
 */
export function calculateBox1Tax(taxableIncome, laborIncome, config, restrictedDeductions = 0) {
  const arbeidskorting = config.calculateArbeidskorting(Math.max(0, laborIncome || 0));

  if (!(taxableIncome > 0)) {
    return {
      bracketTax: 0,
      tariefsaanpassing: 0,
      grossTax: 0,
      algemeneHeffingskorting: 0,
      arbeidskorting: 0,
      totalTaxCredits: 0,
      finalTax: 0
    };
  }

  let bracketTax = 0;
  if (taxableIncome <= config.b1Limit) {
    bracketTax = taxableIncome * config.r1;
  } else if (taxableIncome <= config.b2Limit) {
    bracketTax = (config.b1Limit * config.r1) + ((taxableIncome - config.b1Limit) * config.r2);
  } else {
    bracketTax = (config.b1Limit * config.r1) +
                 ((config.b2Limit - config.b1Limit) * config.r2) +
                 ((taxableIncome - config.b2Limit) * config.r3);
  }

  const tariefsaanpassing = calculateTariefsaanpassing(taxableIncome, restrictedDeductions, config);
  const grossTax = bracketTax + tariefsaanpassing;

  // Algemene Heffingskorting (phase-out over verzamelinkomen)
  let ahk = config.maxAlgemeneHeffingskorting;
  if (taxableIncome > config.ahkThreshold) {
    ahk = Math.max(0, config.maxAlgemeneHeffingskorting - config.ahkRate * (taxableIncome - config.ahkThreshold));
  }

  const totalCredits = Math.min(grossTax, ahk + arbeidskorting);
  const finalTax = Math.max(0, grossTax - totalCredits);

  return {
    bracketTax,
    tariefsaanpassing,
    grossTax,
    algemeneHeffingskorting: ahk,
    arbeidskorting,
    totalTaxCredits: totalCredits,
    finalTax
  };
}

/**
 * Main calculation function for ZZP tax.
 */
export function calculateZZPTax(inputs = {}) {
  const taxYear = SUPPORTED_YEARS.includes(inputs.taxYear) ? inputs.taxYear : defaultTaxYear();
  const config = TAX_CONFIG[taxYear];

  const calculationMode = inputs.calculationMode === 'annual' ? 'annual' : 'hourly';
  const hourlyRate = Math.max(0, parseFloat(inputs.hourlyRate) || 0);
  const billableHours = Math.max(0, parseFloat(inputs.billableHours) || 0);
  const annualRevenueInput = Math.max(0, parseFloat(inputs.annualRevenue) || 0);

  const grossRevenue = calculationMode === 'annual'
    ? annualRevenueInput
    : hourlyRate * billableHours;

  const operatingExpenses = Math.max(0, parseFloat(inputs.operatingExpenses) || 0);
  const aovInsurance = Math.max(0, parseFloat(inputs.aovInsurance) || 0);
  const pensionContribution = Math.max(0, parseFloat(inputs.pensionContribution) || 0);

  // AOV premiums are a personal deduction (uitgaven voor inkomensvoorzieningen), not a business cost.
  const totalExpenses = operatingExpenses;
  const profitBeforeDeductions = Math.max(0, grossRevenue - operatingExpenses);

  const hasUrencriterium = Boolean(inputs.hasUrencriterium);
  const hasStartersaftrek = Boolean(inputs.hasStartersaftrek);

  let zelfstandigenaftrek = 0;
  let startersaftrek = 0;

  if (hasUrencriterium && profitBeforeDeductions > 0) {
    zelfstandigenaftrek = Math.min(profitBeforeDeductions, config.zelfstandigenaftrek);
    const remainingForStarters = profitBeforeDeductions - zelfstandigenaftrek;
    if (hasStartersaftrek && remainingForStarters > 0) {
      startersaftrek = Math.min(remainingForStarters, config.startersaftrek);
    }
  }

  const totalEntrepreneurDeductions = zelfstandigenaftrek + startersaftrek;
  const profitAfterEntrepreneurDeductions = Math.max(0, profitBeforeDeductions - totalEntrepreneurDeductions);

  // MKB-winstvrijstelling (12.7%)
  const mkbWinstvrijstelling = profitAfterEntrepreneurDeductions * config.mkbRate;
  const taxableProfit = Math.max(0, profitAfterEntrepreneurDeductions - mkbWinstvrijstelling);

  // Zvw (capped). Bijdrage-inkomen = belastbare winst uit onderneming (art. 43 Zvw), so AOV and
  // lijfrente do not lower it. Text quoted in Kamerstuk 29763 nr. 3, the 2004 explanatory memorandum:
  // https://zoek.officielebekendmakingen.nl/kst-29763-3.html
  const zvwBase = Math.min(taxableProfit, config.zvwCap);
  const zvwContribution = zvwBase * config.zvwRate;

  // Box 1 taxable income: belastbare winst minus uitgaven voor inkomensvoorzieningen (AOV + lijfrente).
  const aovDeduction = aovInsurance;
  const taxableIncomeBox1 = Math.max(0, taxableProfit - aovDeduction - pensionContribution);

  // Box 1 Income Tax. Arbeidskorting uses arbeidsinkomen = profit before ondernemersaftrek and MKB.
  const restrictedDeductions = totalEntrepreneurDeductions + mkbWinstvrijstelling;
  const box1Result = calculateBox1Tax(taxableIncomeBox1, profitBeforeDeductions, config, restrictedDeductions);

  // Net annual take-home
  const netAnnual = grossRevenue - operatingExpenses - zvwContribution - box1Result.finalTax - pensionContribution - aovDeduction;
  const netMonthly = netAnnual / 12;

  // Period divisions
  // Standard full-time freelance model: 48 weeks/year
  const workingWeeks = 48;
  const workingHoursPerWeek = billableHours > 0 ? (billableHours / workingWeeks) : 36;
  const workingDaysPerWeek = Math.max(1, Math.min(7, workingHoursPerWeek / 8));
  const workingDaysPerYear = workingWeeks * workingDaysPerWeek;

  const periods = {
    year: {
      factor: 1,
      revenue: grossRevenue,
      expenses: totalExpenses,
      profit: profitBeforeDeductions,
      zvw: zvwContribution,
      tax: box1Result.finalTax,
      pension: pensionContribution,
      aov: aovDeduction,
      net: netAnnual
    },
    quarter: {
      factor: 4,
      revenue: grossRevenue / 4,
      expenses: totalExpenses / 4,
      profit: profitBeforeDeductions / 4,
      zvw: zvwContribution / 4,
      tax: box1Result.finalTax / 4,
      pension: pensionContribution / 4,
      aov: aovDeduction / 4,
      net: netAnnual / 4
    },
    month: {
      factor: 12,
      revenue: grossRevenue / 12,
      expenses: totalExpenses / 12,
      profit: profitBeforeDeductions / 12,
      zvw: zvwContribution / 12,
      tax: box1Result.finalTax / 12,
      pension: pensionContribution / 12,
      aov: aovDeduction / 12,
      net: netMonthly
    },
    week: {
      factor: workingWeeks,
      revenue: grossRevenue / workingWeeks,
      expenses: totalExpenses / workingWeeks,
      profit: profitBeforeDeductions / workingWeeks,
      zvw: zvwContribution / workingWeeks,
      tax: box1Result.finalTax / workingWeeks,
      pension: pensionContribution / workingWeeks,
      aov: aovDeduction / workingWeeks,
      net: netAnnual / workingWeeks
    },
    day: {
      factor: workingDaysPerYear,
      revenue: workingDaysPerYear > 0 ? grossRevenue / workingDaysPerYear : 0,
      expenses: workingDaysPerYear > 0 ? totalExpenses / workingDaysPerYear : 0,
      profit: workingDaysPerYear > 0 ? profitBeforeDeductions / workingDaysPerYear : 0,
      zvw: workingDaysPerYear > 0 ? zvwContribution / workingDaysPerYear : 0,
      tax: workingDaysPerYear > 0 ? box1Result.finalTax / workingDaysPerYear : 0,
      pension: workingDaysPerYear > 0 ? pensionContribution / workingDaysPerYear : 0,
      aov: workingDaysPerYear > 0 ? aovDeduction / workingDaysPerYear : 0,
      net: workingDaysPerYear > 0 ? netAnnual / workingDaysPerYear : 0
    },
    hour: {
      factor: billableHours,
      revenue: billableHours > 0 ? (grossRevenue / billableHours) : 0,
      expenses: billableHours > 0 ? (totalExpenses / billableHours) : 0,
      profit: billableHours > 0 ? (profitBeforeDeductions / billableHours) : 0,
      zvw: billableHours > 0 ? (zvwContribution / billableHours) : 0,
      tax: billableHours > 0 ? (box1Result.finalTax / billableHours) : 0,
      pension: billableHours > 0 ? (pensionContribution / billableHours) : 0,
      aov: billableHours > 0 ? (aovDeduction / billableHours) : 0,
      net: billableHours > 0 ? (netAnnual / billableHours) : 0
    }
  };

  const effectiveTaxRate = profitBeforeDeductions > 0
    ? ((box1Result.finalTax + zvwContribution) / profitBeforeDeductions) * 100
    : 0;

  const netMargin = grossRevenue > 0
    ? (netAnnual / grossRevenue) * 100
    : 0;

  return {
    inputs: {
      taxYear,
      calculationMode,
      hourlyRate,
      billableHours,
      annualRevenue: annualRevenueInput,
      operatingExpenses,
      aovInsurance,
      pensionContribution,
      hasUrencriterium,
      hasStartersaftrek
    },
    grossRevenue,
    operatingExpenses,
    totalExpenses,
    profitBeforeDeductions,
    zelfstandigenaftrek,
    startersaftrek,
    totalEntrepreneurDeductions,
    profitAfterEntrepreneurDeductions,
    mkbWinstvrijstelling,
    taxableProfit,
    zvwContribution,
    zvwCap: config.zvwCap,
    zvwRate: config.zvwRate,
    pensionDeduction: pensionContribution,
    aovDeduction,
    personalDeductions: aovDeduction + pensionContribution,
    taxableIncomeBox1,
    box1BracketTax: box1Result.bracketTax,
    tariefsaanpassing: box1Result.tariefsaanpassing,
    box1GrossTax: box1Result.grossTax,
    algemeneHeffingskorting: box1Result.algemeneHeffingskorting,
    arbeidskorting: box1Result.arbeidskorting,
    totalTaxCredits: box1Result.totalTaxCredits,
    finalBox1Tax: box1Result.finalTax,
    netAnnual,
    netMonthly,
    netWeekly: periods.week.net,
    netDaily: periods.day.net,
    netHourly: periods.hour.net,
    effectiveTaxRate,
    netMargin,
    breakdownPeriods: periods
  };
}
