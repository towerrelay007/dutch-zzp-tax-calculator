import { calculateZZPTax, defaultTaxYear, SUPPORTED_YEARS, TAX_CONFIG } from './tax-engine.js';
import { t } from './i18n.js';
import { CALCULATOR_DEFAULTS as DEFAULTS, defaultUrencriterium } from './defaults.js';

// Application State
const state = {
  lang: 'en',
  taxYear: defaultTaxYear(),
  calculationMode: 'hourly',
  activePeriod: 'month',
  userOverrodeUrencriterium: false
};

// Currency Formatter (Dutch formatting)
function formatCurrency(amount, allowNegative = false) {
  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const formatted = new Intl.NumberFormat('nl-NL', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0
  }).format(absAmount);

  if (isNegative && allowNegative) {
    return '-' + formatted;
  }
  return formatted;
}

function formatDeduction(amount) {
  const absAmount = Math.abs(amount || 0);
  if (absAmount === 0) {
    return formatCurrency(0);
  }
  return '-' + formatCurrency(absAmount);
}

// Elements
const elements = {
  // Language toggle
  langEN: document.getElementById('langEN'),
  langNL: document.getElementById('langNL'),

  // Year toggle
  taxYear2027: document.getElementById('taxYear2027'),
  taxYear2026: document.getElementById('taxYear2026'),
  taxYear2025: document.getElementById('taxYear2025'),
  activeYearBadge: document.getElementById('activeYearBadge'),
  zaLabel: document.getElementById('zaLabel'),
  startersaftrekSub: document.getElementById('startersaftrekSub'),
  provisionalNote: document.getElementById('provisionalNote'),

  // Mode toggle
  modeHourly: document.getElementById('modeHourly'),
  modeAnnual: document.getElementById('modeAnnual'),
  hourlyModeGroup: document.getElementById('hourlyModeGroup'),
  annualRevenueContainer: document.getElementById('annualRevenueContainer'),

  // Inputs
  hourlyRate: document.getElementById('hourlyRate'),
  billableHours: document.getElementById('billableHours'),
  hoursDisplay: document.getElementById('hoursDisplay'),
  annualRevenue: document.getElementById('annualRevenue'),
  expenses: document.getElementById('expenses'),
  aov: document.getElementById('aov'),
  pension: document.getElementById('pension'),
  urencriterium: document.getElementById('urencriterium'),
  startersaftrek: document.getElementById('startersaftrek'),

  // Action buttons
  btnCopyLink: document.getElementById('btnCopyLink'),
  btnReset: document.getElementById('btnReset'),
  toastNotification: document.getElementById('toastNotification'),

  // Hero cards
  netMonthly: document.getElementById('netMonthly'),
  netAnnual: document.getElementById('netAnnual'),
  effectiveRateBadge: document.getElementById('effectiveRateBadge'),
  netMarginBadge: document.getElementById('netMarginBadge'),

  // Period Tabs
  tabButtons: document.querySelectorAll('.tab-btn'),
  periodGross: document.getElementById('periodGross'),
  periodExpenses: document.getElementById('periodExpenses'),
  periodTaxable: document.getElementById('periodTaxable'),
  periodZvw: document.getElementById('periodZvw'),
  periodTax: document.getElementById('periodTax'),
  periodPersonal: document.getElementById('periodPersonal'),
  periodNet: document.getElementById('periodNet'),

  // Distribution Bar
  distNetBar: document.getElementById('distNetBar'),
  distTaxBar: document.getElementById('distTaxBar'),
  distPensionBar: document.getElementById('distPensionBar'),
  distExpBar: document.getElementById('distExpBar'),
  distNetLabel: document.getElementById('distNetLabel'),
  distTaxLabel: document.getElementById('distTaxLabel'),
  distPensionLabel: document.getElementById('distPensionLabel'),
  distExpLabel: document.getElementById('distExpLabel'),

  // Detailed Step Table
  outRevenue: document.getElementById('outRevenue'),
  outExpenses: document.getElementById('outExpenses'),
  outProfitBefore: document.getElementById('outProfitBefore'),
  outZA: document.getElementById('outZA'),
  outStarters: document.getElementById('outStarters'),
  outMKB: document.getElementById('outMKB'),
  outTaxableProfit: document.getElementById('outTaxableProfit'),
  zvwLabel: document.getElementById('zvwLabel'),
  zvwTooltip: document.getElementById('zvwTooltip'),
  outZvw: document.getElementById('outZvw'),
  outPensionDed: document.getElementById('outPensionDed'),
  outTaxableIncome: document.getElementById('outTaxableIncome'),
  outBox1Gross: document.getElementById('outBox1Gross'),
  outCredits: document.getElementById('outCredits'),
  outTax: document.getElementById('outTax'),
  outNetTakeHome: document.getElementById('outNetTakeHome')
};

// The language of the page (<html lang>, set by build.js on /en/ and /nl/). It beats hash and localStorage.
function pageLanguage() {
  const lang = document.documentElement && document.documentElement.lang;
  return lang === 'nl' || lang === 'en' ? lang : null;
}

// Language links (<a id="langEN">, <a id="langNL">) point to the other language page.
// Their href keeps the current hash, with lang= set to the target language.
const langLinkBase = {};
function captureLangLinks() {
  [['en', elements.langEN], ['nl', elements.langNL]].forEach(([lang, link]) => {
    const href = link && link.getAttribute ? link.getAttribute('href') : null;
    if (href) langLinkBase[lang] = href.split('#')[0];
  });
}

function updateLangLinks(params) {
  [['en', elements.langEN], ['nl', elements.langNL]].forEach(([lang, link]) => {
    if (!link || !langLinkBase[lang]) return;
    const linkParams = new URLSearchParams(params);
    linkParams.set('lang', lang);
    link.href = langLinkBase[lang] + '#' + linkParams.toString();
  });
}

// URL Hash Parsing and Updating
function parseHash() {
  try {
    const storedLang = localStorage.getItem('zzp_lang');
    if (storedLang === 'nl' || storedLang === 'en') {
      state.lang = storedLang;
    }
  } catch {}

  parseHashParams();

  const pageLang = pageLanguage();
  if (pageLang) state.lang = pageLang;
}

function parseHashParams() {
  if (!window.location.hash || window.location.hash.length <= 1) return;
  try {
    const params = new URLSearchParams(window.location.hash.substring(1));
    if (params.has('lang')) {
      const l = params.get('lang');
      if (l === 'nl' || l === 'en') state.lang = l;
    }
    if (params.has('year')) {
      const year = parseInt(params.get('year'), 10);
      if (SUPPORTED_YEARS.includes(year)) state.taxYear = year;
    }
    if (params.has('mode')) {
      const mode = params.get('mode');
      if (mode === 'annual' || mode === 'hourly') state.calculationMode = mode;
    }
    if (params.has('rate') && elements.hourlyRate) elements.hourlyRate.value = params.get('rate');
    if (params.has('hours') && elements.billableHours) elements.billableHours.value = params.get('hours');
    if (params.has('rev') && elements.annualRevenue) elements.annualRevenue.value = params.get('rev');
    if (params.has('exp') && elements.expenses) elements.expenses.value = params.get('exp');
    if (params.has('aov') && elements.aov) elements.aov.value = params.get('aov');
    if (params.has('pension') && elements.pension) elements.pension.value = params.get('pension');
    if (params.has('uc') && elements.urencriterium) {
      elements.urencriterium.checked = params.get('uc') === '1';
      state.userOverrodeUrencriterium = true;
    }
    if (params.has('sa') && elements.startersaftrek) {
      elements.startersaftrek.checked = params.get('sa') === '1';
    }
    if (params.has('period')) {
      const period = params.get('period');
      if (['year', 'quarter', 'month', 'week', 'day', 'hour'].includes(period)) {
        state.activePeriod = period;
      }
    }
  } catch (err) {
    console.warn('Could not parse URL hash params', err);
  }
}

function updateHash() {
  const params = new URLSearchParams();
  params.set('lang', state.lang);
  params.set('year', state.taxYear);
  params.set('mode', state.calculationMode);
  params.set('rate', elements.hourlyRate.value);
  params.set('hours', elements.billableHours.value);
  params.set('rev', elements.annualRevenue.value);
  params.set('exp', elements.expenses.value);
  params.set('aov', elements.aov.value);
  params.set('pension', elements.pension.value);
  // Only a manual choice is saved: an untouched box stays automatic after a reload or in a shared link.
  if (state.userOverrodeUrencriterium) params.set('uc', elements.urencriterium.checked ? '1' : '0');
  params.set('sa', elements.startersaftrek.checked ? '1' : '0');
  params.set('period', state.activePeriod);

  updateLangLinks(params);
  const newHash = '#' + params.toString();
  if (window.location.hash !== newHash) {
    window.history.replaceState(null, '', newHash);
  }
}

export function setLanguage(lang) {
  if (lang !== 'nl' && lang !== 'en') lang = 'en';
  state.lang = lang;
  try {
    localStorage.setItem('zzp_lang', lang);
  } catch {}
  document.documentElement.lang = lang;

  if (lang === 'nl') {
    elements.langNL.classList.add('active');
    elements.langNL.classList.remove('text-slate-600');
    elements.langEN.classList.remove('active');
    elements.langEN.classList.add('text-slate-600');
  } else {
    elements.langEN.classList.add('active');
    elements.langEN.classList.remove('text-slate-600');
    elements.langNL.classList.remove('active');
    elements.langNL.classList.add('text-slate-600');
  }

  // Update all declarative data-i18n elements
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (key) {
      el.innerText = t(key, lang);
    }
  });

  recalculateAndRender();
}

// Main Recalculate and Render Function
export function recalculateAndRender() {
  try {
    // Sync year toggles
    SUPPORTED_YEARS.forEach(year => {
      const button = elements[`taxYear${year}`];
      if (!button) return;
      if (year === state.taxYear) {
        button.classList.add('active');
        button.classList.remove('text-slate-600');
      } else {
        button.classList.remove('active');
        button.classList.add('text-slate-600');
      }
    });
    if (elements.activeYearBadge) elements.activeYearBadge.innerText = t('activeYearBadge', state.lang, { year: state.taxYear });
    if (elements.zaLabel) elements.zaLabel.innerText = t(`zaLabel${state.taxYear}`, state.lang);
    if (elements.startersaftrekSub) {
      elements.startersaftrekSub.innerText = t(state.taxYear === 2027 ? 'startersaftrekSub2027' : 'startersaftrekSub', state.lang);
    }
    if (elements.provisionalNote) {
      if (TAX_CONFIG[state.taxYear].provisionalKeys.length > 0) {
        elements.provisionalNote.classList.remove('hidden');
      } else {
        elements.provisionalNote.classList.add('hidden');
      }
    }

    // Sync mode views
    if (state.calculationMode === 'annual') {
      if (elements.modeAnnual) {
        elements.modeAnnual.classList.add('bg-white', 'text-blue-600', 'font-semibold', 'shadow-xs');
        elements.modeAnnual.classList.remove('text-slate-600');
      }
      if (elements.modeHourly) {
        elements.modeHourly.classList.remove('bg-white', 'text-blue-600', 'font-semibold', 'shadow-xs');
        elements.modeHourly.classList.add('text-slate-600');
      }
      if (elements.hourlyModeGroup) elements.hourlyModeGroup.classList.add('hidden');
      if (elements.annualRevenueContainer) elements.annualRevenueContainer.classList.remove('hidden');
    } else {
      if (elements.modeHourly) {
        elements.modeHourly.classList.add('bg-white', 'text-blue-600', 'font-semibold', 'shadow-xs');
        elements.modeHourly.classList.remove('text-slate-600');
      }
      if (elements.modeAnnual) {
        elements.modeAnnual.classList.remove('bg-white', 'text-blue-600', 'font-semibold', 'shadow-xs');
        elements.modeAnnual.classList.add('text-slate-600');
      }
      if (elements.hourlyModeGroup) elements.hourlyModeGroup.classList.remove('hidden');
      if (elements.annualRevenueContainer) elements.annualRevenueContainer.classList.add('hidden');
    }

    const hours = parseFloat(elements.billableHours ? elements.billableHours.value : 1500) || 0;
    const wkHours = (hours / 48).toFixed(1);
    const days = ((hours / 48) / 8).toFixed(1);
    if (elements.hoursDisplay) elements.hoursDisplay.innerText = t('hoursDisplay', state.lang, { wkHours, days });

    // Auto urencriterium assistance (auto-checks if >= 1225 unless manually modified)
    if (!state.userOverrodeUrencriterium && elements.urencriterium) {
      elements.urencriterium.checked = defaultUrencriterium(hours);
    }

    // Calculate inputs
    const inputs = {
      taxYear: state.taxYear,
      calculationMode: state.calculationMode,
      hourlyRate: parseFloat(elements.hourlyRate ? elements.hourlyRate.value : 0) || 0,
      billableHours: hours,
      annualRevenue: parseFloat(elements.annualRevenue ? elements.annualRevenue.value : 0) || 0,
      operatingExpenses: parseFloat(elements.expenses ? elements.expenses.value : 0) || 0,
      aovInsurance: parseFloat(elements.aov ? elements.aov.value : 0) || 0,
      pensionContribution: parseFloat(elements.pension ? elements.pension.value : 0) || 0,
      hasUrencriterium: elements.urencriterium ? elements.urencriterium.checked : true,
      hasStartersaftrek: elements.startersaftrek ? elements.startersaftrek.checked : false
    };

    const res = calculateZZPTax(inputs);

    // Render Hero
    if (elements.netMonthly) elements.netMonthly.innerText = formatCurrency(res.netMonthly, true);
    if (elements.netAnnual) elements.netAnnual.innerText = formatCurrency(res.netAnnual, true);
    if (elements.effectiveRateBadge) elements.effectiveRateBadge.innerText = t('taxRateBadge', state.lang, { rate: res.effectiveTaxRate.toFixed(1) });
    if (elements.netMarginBadge) elements.netMarginBadge.innerText = t('netMarginBadge', state.lang, { margin: res.netMargin.toFixed(1) });

    // Render Period Summary
    if (elements.tabButtons) {
      elements.tabButtons.forEach(btn => {
        if (btn.dataset.period === state.activePeriod) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
    }

    const periodData = res.breakdownPeriods[state.activePeriod] || res.breakdownPeriods.month;
    if (elements.periodGross) elements.periodGross.innerText = formatCurrency(periodData.revenue);
    if (elements.periodExpenses) elements.periodExpenses.innerText = formatDeduction(periodData.expenses);
    if (elements.periodTaxable) elements.periodTaxable.innerText = formatCurrency(periodData.profit);
    if (elements.periodZvw) elements.periodZvw.innerText = formatDeduction(periodData.zvw);
    if (elements.periodTax) elements.periodTax.innerText = formatDeduction(periodData.tax);
    if (elements.periodPersonal) elements.periodPersonal.innerText = formatDeduction(periodData.aov + periodData.pension);
    if (elements.periodNet) elements.periodNet.innerText = formatCurrency(periodData.net, true);

    // Render Visual Distribution Bar
    let netShare = 0;
    let taxShare = 0;
    let pensionShare = 0;
    let expShare = 0;

    if (res.grossRevenue > 0) {
      netShare = Math.max(0, (res.netAnnual / res.grossRevenue) * 100);
      taxShare = Math.max(0, ((res.finalBox1Tax + res.zvwContribution) / res.grossRevenue) * 100);
      // AOV is grouped with pension: both are personal deductions (uitgaven voor inkomensvoorzieningen).
      pensionShare = Math.max(0, (res.personalDeductions / res.grossRevenue) * 100);
      expShare = Math.max(0, (res.operatingExpenses / res.grossRevenue) * 100);
    }

    if (elements.distNetBar) elements.distNetBar.style.width = `${netShare.toFixed(1)}%`;
    if (elements.distTaxBar) elements.distTaxBar.style.width = `${taxShare.toFixed(1)}%`;
    if (elements.distPensionBar) elements.distPensionBar.style.width = `${pensionShare.toFixed(1)}%`;
    if (elements.distExpBar) elements.distExpBar.style.width = `${expShare.toFixed(1)}%`;

    if (elements.distNetLabel) elements.distNetLabel.innerText = `${netShare.toFixed(1)}%`;
    if (elements.distTaxLabel) elements.distTaxLabel.innerText = `${taxShare.toFixed(1)}%`;
    if (elements.distPensionLabel) elements.distPensionLabel.innerText = `${pensionShare.toFixed(1)}%`;
    if (elements.distExpLabel) elements.distExpLabel.innerText = `${expShare.toFixed(1)}%`;

    // Render Step-by-Step Table
    if (elements.outRevenue) elements.outRevenue.innerText = formatCurrency(res.grossRevenue);
    if (elements.outExpenses) elements.outExpenses.innerText = formatDeduction(res.operatingExpenses);
    if (elements.outProfitBefore) elements.outProfitBefore.innerText = formatCurrency(res.profitBeforeDeductions);
    if (elements.outZA) elements.outZA.innerText = formatDeduction(res.zelfstandigenaftrek);
    if (elements.outStarters) elements.outStarters.innerText = formatDeduction(res.startersaftrek);
    if (elements.outMKB) elements.outMKB.innerText = formatDeduction(res.mkbWinstvrijstelling);
    if (elements.outTaxableProfit) elements.outTaxableProfit.innerText = formatCurrency(res.taxableProfit);

    if (elements.zvwLabel) elements.zvwLabel.innerText = t('rowZvw', state.lang, { rate: (res.zvwRate * 100).toFixed(2) });
    if (elements.zvwTooltip) {
      elements.zvwTooltip.title = t('zvwCapTooltip', state.lang, {
        cap: res.zvwCap.toLocaleString('nl-NL'),
        max: Math.round(res.zvwCap * res.zvwRate).toLocaleString('nl-NL')
      });
    }
    if (elements.outZvw) elements.outZvw.innerText = formatDeduction(res.zvwContribution);

    // Personal deductions row: AOV + lijfrente
    if (elements.outPensionDed) elements.outPensionDed.innerText = formatDeduction(res.personalDeductions);
    if (elements.outTaxableIncome) elements.outTaxableIncome.innerText = formatCurrency(res.taxableIncomeBox1);
    if (elements.outBox1Gross) elements.outBox1Gross.innerText = formatCurrency(res.box1GrossTax);
    if (elements.outCredits) elements.outCredits.innerText = formatDeduction(res.totalTaxCredits);
    if (elements.outTax) elements.outTax.innerText = formatDeduction(res.finalBox1Tax);
    if (elements.outNetTakeHome) elements.outNetTakeHome.innerText = formatCurrency(res.netAnnual, true);

    updateHash();
  } catch (err) {
    console.error('Error during recalculateAndRender:', err);
  }
}

// Bind Event Listeners
function initListeners() {
  // Language links are plain <a> elements to the other language page (see updateLangLinks).

  // Input fields
  const inputList = [
    elements.hourlyRate,
    elements.billableHours,
    elements.annualRevenue,
    elements.expenses,
    elements.aov,
    elements.pension
  ];

  inputList.forEach(input => {
    if (!input) return;
    input.addEventListener('input', () => recalculateAndRender());
  });

  if (elements.urencriterium) {
    elements.urencriterium.addEventListener('change', () => {
      state.userOverrodeUrencriterium = true;
      recalculateAndRender();
    });
  }

  if (elements.startersaftrek) {
    elements.startersaftrek.addEventListener('change', () => recalculateAndRender());
  }

  // Rate chips
  document.querySelectorAll('.preset-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      const rate = e.currentTarget.dataset.rate;
      if (rate && elements.hourlyRate) {
        elements.hourlyRate.value = rate;
        recalculateAndRender();
      }
    });
  });

  // Year toggle
  SUPPORTED_YEARS.forEach(year => {
    elements[`taxYear${year}`].addEventListener('click', () => {
      state.taxYear = year;
      recalculateAndRender();
    });
  });

  // Mode toggle
  elements.modeHourly.addEventListener('click', () => {
    state.calculationMode = 'hourly';
    // Sync annual revenue to match hourly revenue for smooth transition
    const hours = parseFloat(elements.billableHours.value) || 0;
    const rate = parseFloat(elements.hourlyRate.value) || 0;
    elements.annualRevenue.value = Math.round(hours * rate);
    recalculateAndRender();
  });

  elements.modeAnnual.addEventListener('click', () => {
    state.calculationMode = 'annual';
    const hours = parseFloat(elements.billableHours.value) || 0;
    const rate = parseFloat(elements.hourlyRate.value) || 0;
    elements.annualRevenue.value = Math.round(hours * rate);
    recalculateAndRender();
  });

  // Period Tabs
  elements.tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const period = e.currentTarget.dataset.period;
      if (period) {
        state.activePeriod = period;
        recalculateAndRender();
      }
    });
  });

  // Copy Link / Share
  elements.btnCopyLink.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast(t('linkCopied', state.lang));
    } catch {
      showToast(t('linkCopyFailed', state.lang));
    }
  });

  // Reset Button
  elements.btnReset.addEventListener('click', () => {
    state.taxYear = defaultTaxYear(); // the date at reset time, not at page load
    state.calculationMode = DEFAULTS.calculationMode;
    state.activePeriod = 'month';
    state.userOverrodeUrencriterium = false;

    elements.hourlyRate.value = DEFAULTS.hourlyRate;
    elements.billableHours.value = DEFAULTS.billableHours;
    elements.annualRevenue.value = DEFAULTS.annualRevenue;
    elements.expenses.value = DEFAULTS.expenses;
    elements.aov.value = DEFAULTS.aov;
    elements.pension.value = DEFAULTS.pension;
    elements.urencriterium.checked = DEFAULTS.urencriterium;
    elements.startersaftrek.checked = DEFAULTS.startersaftrek;

    window.history.replaceState(null, '', window.location.pathname);
    recalculateAndRender();
    showToast(t('resetToast', state.lang));
  });
}

function showToast(message) {
  if (!elements.toastNotification) return;
  const label = elements.toastNotification.querySelector('span');
  if (label) label.innerText = message;
  elements.toastNotification.classList.remove('translate-y-20', 'opacity-0');
  setTimeout(() => {
    elements.toastNotification.classList.add('translate-y-20', 'opacity-0');
  }, 2200);
}

// Initial boot
window.addEventListener('DOMContentLoaded', () => {
  captureLangLinks();
  parseHash();
  initListeners();
  setLanguage(state.lang);
});

// A hash edited in the address bar (or a same-page link) applies without a reload.
window.addEventListener('hashchange', () => {
  parseHash();
  setLanguage(state.lang);
});
