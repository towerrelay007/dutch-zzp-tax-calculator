/**
 * Internationalization (i18n) translation dictionary and helpers
 * Supporting English (en) and Dutch (nl).
 */

export const TRANSLATIONS = {
  en: {
    // Header
    appTitle: "Dutch tax calculator: self-employed ZZP (2025, 2026, 2027)",
    taxYearsBadge: "Tax years 2025, 2026 and 2027",
    appSubtitle: "Calculate net take-home pay, Box 1 income tax, Zvw healthcare tax, and deductions for Dutch sole proprietors (eenmanszaken).",
    shareBtn: "Share",
    resetBtn: "Reset",
    resetTitle: "Reset all fields to defaults",
    countryNL: "Netherlands",
    presetsLabel: "Presets:",
    ariaAov: "AOV explanation",
    ariaPension: "Pension explanation",
    ariaUrencriterium: "Urencriterium explanation",
    ariaZA: "Zelfstandigenaftrek explanation",
    ariaStarters: "Startersaftrek explanation",
    ariaMKB: "MKB-winstvrijstelling explanation",
    ariaFiscaleWinst: "Taxable profit explanation",
    ariaZvw: "Zvw explanation",
    ariaPersonal: "Personal deductions explanation",
    ariaTaxable: "Taxable income explanation",
    ariaCredits: "Tax credits explanation",
    distNetTitle: "Net Income",
    distTaxTitle: "Taxes & Zvw",
    distPensionTitle: "Pension & AOV",
    distExpTitle: "Operating Expenses",
    rowZvwShort: "Zvw Healthcare Tax",
    zvwCapTooltip: "Applied up to €{cap} cap. Max contribution: €{max}",
    linkCopied: "Link copied to clipboard!",
    linkCopyFailed: "Could not copy link automatically",
    resetToast: "Reset to default values",

    // Input Modes & Presets
    businessInputsTitle: "💼 Business Inputs",
    modeHourly: "Hourly Rate",
    modeAnnual: "Annual Revenue",
    hourlyRateLabel: "Hourly Rate (€ / hr ex. VAT)",
    exBtw: "excl. 21% btw",
    billableHoursLabel: "Billable Hours / Year",
    billableHoursHelp: "Full-time standard freelance is ~1,400 to 1,600 billable hours across 48 weeks.",
    hoursDisplay: "{wkHours} hrs/wk (~{days} days)",
    annualRevenueLabel: "Annual Gross Turnover (€)",
    annualRevenueHelp: "excl. VAT / BTW",
    expensesLabel: "Operating Expenses (€ / year)",
    expensesHelp: "Equipment, laptop, accountant, software, subscriptions, mobile, travel.",
    aovLabel: "AOV Disability Insurance (€ / year)",
    aovHelp: "AOV premiums (periodic payout) are a personal deduction in Box 1, not a business cost.",
    pensionLabel: "Pension / Lijfrente (€ / year)",
    pensionHelp: "Tax-deductible retirement deposit (jaarruimte / reserveringsruimte).",
    urencriteriumTitle: "Urencriterium (≥ 1,225 hrs)",
    zaLabel2027: "Unlocks €900 Zelfstandigenaftrek",
    zaLabel2026: "Unlocks €1,200 Zelfstandigenaftrek",
    zaLabel2025: "Unlocks €2,470 Zelfstandigenaftrek",
    startersaftrekTitle: "Startersaftrek",
    startersaftrekSub: "Extra €2,123 deduction (first 3 yrs)",
    startersaftrekSub2027: "Extra €10 deduction (first 3 yrs)",
    provisionalNote: "Provisional 2027 figures: the 2027 tax plan is not final yet, so amounts can still change. The 2027 arbeidskorting still uses the 2026 table, because the 2027 table is not published yet.",

    // Hero Take-Home Banner
    takeHomeHeader: "Estimated Net Take-Home",
    perMonth: "/ month",
    annualNetCash: "annual net cash in pocket",
    taxRateBadge: "{rate}% Tax Rate",
    netMarginBadge: "{margin}% Net Margin",

    // Period Breakdown
    periodBreakdownTitle: "⏱️ Period Breakdown",
    tabYear: "Year",
    tabQuarter: "Quarter",
    tabMonth: "Month",
    tabWeek: "Week",
    tabDay: "Day",
    tabHour: "Hour",
    periodGrossLabel: "Gross Revenue",
    periodExpensesLabel: "Expenses",
    periodTaxableLabel: "Taxable Profit",
    periodZvwLabel: "Zvw Health Premie",
    periodTaxLabel: "Box 1 Income Tax",
    periodPersonalLabel: "Personal deductions (AOV, lijfrente)",
    periodNetLabel: "Net Take-Home",

    // Revenue Distribution
    distTitle: "Where Does Your Turnover Go?",
    distNet: "Net Take-Home:",
    distTax: "Tax & Zvw:",
    distPension: "Pension & AOV:",
    distExp: "Expenses:",

    // Detailed Table
    detailedTitle: "📊 Detailed Dutch Tax Breakdown",
    activeYearBadge: "Tax Year {year}",
    rowRevenue: "Gross Turnover (Omzet)",
    rowExpenses: "Operating Expenses",
    rowProfitBefore: "Gross Business Profit (Winst uit onderneming)",
    rowZA: "Zelfstandigenaftrek",
    rowStarters: "Startersaftrek",
    rowMKB: "MKB-Winstvrijstelling (12.7%)",
    rowTaxableProfit: "Taxable Business Profit (Fiscale Winst)",
    rowZvw: "Zvw Healthcare Tax ({rate}%)",
    rowPersonalDeductions: "Personal deductions (AOV, lijfrente)",
    rowTaxableIncome: "Taxable Income (Box 1)",
    rowBox1Gross: "Gross Box 1 Tax (before credits, incl. tariefsaanpassing)",
    rowCredits: "Applied Tax Credits (Heffingskortingen)",
    rowTax: "Final Box 1 Income Tax",
    rowNetTakeHome: "Annual Net Disposable Cash",

    // Tooltip Explanations
    tipZA: "Tax deduction for entrepreneurs who work at least 1,225 hours per year in their business. €900 in 2027, €1,200 in 2026 (€2,470 in 2025).",
    tipStarters: "Additional tax deduction of €2,123 (2025 and 2026; €10 in 2027) for starting entrepreneurs, applicable in at most 3 of your first 5 years.",
    tipMKB: "Tax exemption of 12.7% on your business profit after deducting Zelfstandigenaftrek & Startersaftrek.",
    tipZvw: "Mandatory income-dependent healthcare contribution over your taxable business profit (AOV and lijfrente do not lower it). In 2027: 5.02% capped at €82,543 base (max €4,144). In 2026: 4.85% capped at €79,409 base (max €3,851). In 2025: 5.26% capped at €75,864 (max €3,990).",
    tipPension: "Tax-deductible deposits into an approved private annuity / pension account (lijfrente) within your annual allowance (jaarruimte).",
    tipAOV: "Premiums for an individual disability insurance (AOV) with periodic payouts are deductible in Box 1 as a personal deduction (uitgaven voor inkomensvoorzieningen), not as a business cost.",
    tipPersonalDeductions: "AOV premiums and lijfrente deposits (uitgaven voor inkomensvoorzieningen). They lower your Box 1 taxable income, but not your business profit or the Zvw base.",
    tipUrencriterium: "Requirement to spend at least 1,225 hours per calendar year on business activities to qualify for entrepreneurial deductions.",
    tipCredits: "Direct reductions on Box 1 income tax: General Tax Credit (Algemene heffingskorting) and Labor Tax Credit (Arbeidskorting).",
    tipFiscaleWinst: "Taxable business profit after deducting operating expenses, entrepreneurial deductions, and the 12.7% MKB exemption.",
    tipTaxableIncome: "Box 1 taxable income (Fiscale winst minus AOV premiums and lijfrente deposits).",

    // Footer
    footerDisclaimer: "Disclaimer: This calculator gives estimates. The 2025 and 2026 figures follow the published Belastingdienst rules. The 2027 figures come from the Belastingplan 2027 bill and the Staatscourant, and some can still change. Consult a registered Dutch tax adviser (belastingadviseur) for individual filings."
  },

  nl: {
    // Header
    appTitle: "Nederlandse ZZP Belastingcalculator: 2025, 2026 en 2027",
    taxYearsBadge: "Belastingjaren 2025, 2026 en 2027",
    appSubtitle: "Bereken je netto besteedbaar inkomen, Box 1 inkomstenbelasting, Zvw premie en ondernemersaftrek voor ZZP en eenmanszaken.",
    shareBtn: "Delen",
    resetBtn: "Herstellen",
    resetTitle: "Zet alle velden terug op de standaardwaarden",
    countryNL: "Nederland",
    presetsLabel: "Snelkeuze:",
    ariaAov: "Uitleg AOV",
    ariaPension: "Uitleg pensioen",
    ariaUrencriterium: "Uitleg urencriterium",
    ariaZA: "Uitleg zelfstandigenaftrek",
    ariaStarters: "Uitleg startersaftrek",
    ariaMKB: "Uitleg mkb-winstvrijstelling",
    ariaFiscaleWinst: "Uitleg fiscale winst",
    ariaZvw: "Uitleg Zvw",
    ariaPersonal: "Uitleg persoonlijke aftrekposten",
    ariaTaxable: "Uitleg belastbaar inkomen",
    ariaCredits: "Uitleg heffingskortingen",
    distNetTitle: "Netto inkomen",
    distTaxTitle: "Belasting & Zvw",
    distPensionTitle: "Pensioen & AOV",
    distExpTitle: "Zakelijke kosten",
    rowZvwShort: "Zvw-premie",
    zvwCapTooltip: "Geldt tot een grondslag van €{cap}. Maximale bijdrage: €{max}",
    linkCopied: "Link gekopieerd naar klembord!",
    linkCopyFailed: "Kon link niet automatisch kopiëren",
    resetToast: "Hersteld naar standaardwaarden",

    // Input Modes & Presets
    businessInputsTitle: "💼 Bedrijfsgegevens",
    modeHourly: "Uurtarief",
    modeAnnual: "Jaaromzet",
    hourlyRateLabel: "Uurtarief (€ / uur excl. btw)",
    exBtw: "excl. 21% btw",
    billableHoursLabel: "Declarabele uren per jaar",
    billableHoursHelp: "Standaard fulltime freelance is ~1.400 tot 1.600 declarabele uren over 48 weken.",
    hoursDisplay: "{wkHours} uur/wk (~{days} dagen)",
    annualRevenueLabel: "Bruto jaaromzet (€)",
    annualRevenueHelp: "excl. btw",
    expensesLabel: "Zakelijke kosten (€ / jaar)",
    expensesHelp: "Apparatuur, laptop, boekhouder, software, abonnementen, telefoon, reiskosten.",
    aovLabel: "AOV Arbeidsongeschiktheid (€ / jaar)",
    aovHelp: "AOV-premies (periodieke uitkering) trek je in Box 1 af als persoonlijke aftrekpost, niet als zakelijke kosten.",
    pensionLabel: "Pensioen / Lijfrente (€ / jaar)",
    pensionHelp: "Fiscaal aftrekbare inleg voor oudedagsvoorziening (jaarruimte / reserveringsruimte).",
    urencriteriumTitle: "Urencriterium (≥ 1.225 uur)",
    zaLabel2027: "Geeft recht op €900 Zelfstandigenaftrek",
    zaLabel2026: "Geeft recht op €1.200 Zelfstandigenaftrek",
    zaLabel2025: "Geeft recht op €2.470 Zelfstandigenaftrek",
    startersaftrekTitle: "Startersaftrek",
    startersaftrekSub: "Extra €2.123 aftrek (eerste 3 jaar)",
    startersaftrekSub2027: "Extra €10 aftrek (eerste 3 jaar)",
    provisionalNote: "Voorlopige cijfers voor 2027: het Belastingplan 2027 is nog niet definitief, dus bedragen kunnen nog veranderen. De arbeidskorting voor 2027 gebruikt nog de tabel van 2026, omdat de tabel voor 2027 nog niet is gepubliceerd.",

    // Hero Take-Home Banner
    takeHomeHeader: "Geschat Netto Inkomen",
    perMonth: "/ maand",
    annualNetCash: "jaarlijks netto besteedbaar",
    taxRateBadge: "{rate}% Effectieve Druk",
    netMarginBadge: "{margin}% Netto Marge",

    // Period Breakdown
    periodBreakdownTitle: "⏱️ Periode Overzicht",
    tabYear: "Jaar",
    tabQuarter: "Kwartaal",
    tabMonth: "Maand",
    tabWeek: "Week",
    tabDay: "Dag",
    tabHour: "Uur",
    periodGrossLabel: "Bruto Omzet",
    periodExpensesLabel: "Kosten",
    periodTaxableLabel: "Fiscale Winst",
    periodZvwLabel: "Zvw Zorgpremie",
    periodTaxLabel: "Inkomstenbelasting Box 1",
    periodPersonalLabel: "Persoonlijke aftrekposten (AOV, lijfrente)",
    periodNetLabel: "Netto Besteedbaar",

    // Revenue Distribution
    distTitle: "Waar gaat je omzet naartoe?",
    distNet: "Netto inkomen:",
    distTax: "Belasting & Zvw:",
    distPension: "Pensioen & AOV:",
    distExp: "Zakelijke kosten:",

    // Detailed Table
    detailedTitle: "📊 Gedetailleerde Fiscale Berekening",
    activeYearBadge: "Belastingjaar {year}",
    rowRevenue: "Bruto omzet (omzet ex. btw)",
    rowExpenses: "Zakelijke kosten",
    rowProfitBefore: "Winst uit onderneming (voor aftrek)",
    rowZA: "Zelfstandigenaftrek",
    rowStarters: "Startersaftrek",
    rowMKB: "MKB-winstvrijstelling (12,7%)",
    rowTaxableProfit: "Belastbare winst uit onderneming",
    rowZvw: "Zorgverzekeringswet premie ({rate}%)",
    rowPersonalDeductions: "Persoonlijke aftrekposten (AOV, lijfrente)",
    rowTaxableIncome: "Belastbaar inkomen uit werk en woning (Box 1)",
    rowBox1Gross: "Bruto inkomstenbelasting (voor heffingskorting, incl. tariefsaanpassing)",
    rowCredits: "Toegepaste heffingskortingen (AHK + Arbeidskorting)",
    rowTax: "Te betalen inkomstenbelasting Box 1",
    rowNetTakeHome: "Jaarlijks netto besteedbaar inkomen",

    // Tooltip Explanations
    tipZA: "Fiscale aftrekpost voor ondernemers die minimaal 1.225 uur per kalenderjaar aan hun bedrijf besteden. €900 in 2027, €1.200 in 2026 (€2.470 in 2025).",
    tipStarters: "Aanvullende aftrek van €2.123 (2025 en 2026; €10 in 2027) voor startende ondernemers, maximaal 3 keer toepasbaar in de eerste 5 jaar.",
    tipMKB: "Fiscale vrijstelling van 12,7% over de winst na aftrek van Zelfstandigenaftrek en Startersaftrek.",
    tipZvw: "Verplichte inkomensafhankelijke bijdrage Zorgverzekeringswet over je belastbare winst (AOV en lijfrente verlagen deze niet). In 2027: 5,02% tot max €82.543 grondslag (max €4.144). In 2026: 4,85% tot max €79.409 grondslag (max €3.851). In 2025: 5,26% tot €75.864 (max €3.990).",
    tipPension: "Fiscaal aftrekbare stortingen in een lijfrente- of pensioenrekening binnen je jaarruimte / reserveringsruimte.",
    tipAOV: "Premies voor een individuele arbeidsongeschiktheidsverzekering (AOV) met periodieke uitkering trek je in Box 1 af als uitgaven voor inkomensvoorzieningen, niet als zakelijke kosten.",
    tipPersonalDeductions: "AOV-premies en lijfrente-inleg (uitgaven voor inkomensvoorzieningen). Ze verlagen je belastbaar inkomen in Box 1, maar niet je winst of de Zvw-grondslag.",
    tipUrencriterium: "Voorwaarde om minimaal 1.225 uur per kalenderjaar aan je onderneming te besteden om recht te hebben op ondernemersaftrek.",
    tipCredits: "Directe verminderingen op de te betalen Box 1 belasting: Algemene heffingskorting en Arbeidskorting.",
    tipFiscaleWinst: "Belastbare winst uit onderneming na aftrek van kosten, ondernemersaftrek en de 12,7% MKB-winstvrijstelling.",
    tipTaxableIncome: "Belastbaar inkomen uit werk en woning (Fiscale winst minus AOV-premies en lijfrente-inleg).",

    // Footer
    footerDisclaimer: "Disclaimer: Deze calculator geeft schattingen. De cijfers voor 2025 en 2026 volgen de gepubliceerde regels van de Belastingdienst. De cijfers voor 2027 komen uit het wetsvoorstel Belastingplan 2027 en de Staatscourant, en sommige kunnen nog veranderen. Raadpleeg een geregistreerd belastingadviseur voor definitieve aangiften."
  }
};

/**
 * Returns translation for a given key, language, and optional variables.
 */
export function t(key, lang = 'en', vars = {}) {
  const bundle = TRANSLATIONS[lang] || TRANSLATIONS.en;
  let text = bundle[key] || TRANSLATIONS.en[key] || key;

  if (vars && typeof vars === 'object') {
    Object.keys(vars).forEach(varKey => {
      text = text.replaceAll(`{${varKey}}`, vars[varKey]);
    });
  }

  return text;
}
