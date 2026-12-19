// tests/app-dom.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateZZPTax, SUPPORTED_YEARS, TAX_CONFIG } from '../js/tax-engine.js';
import { TRANSLATIONS } from '../js/i18n.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const calculatorPath = path.resolve(__dirname, '../templates/calculator.html');
const layoutPath = path.resolve(__dirname, '../templates/layout.html');
const appJsPath = path.resolve(__dirname, '../js/app.js');
// The calculator page is the calculator template rendered inside the layout (header, language links, footer).
const readPage = () => fs.readFileSync(calculatorPath, 'utf8') + '\n' + fs.readFileSync(layoutPath, 'utf8');

test('all getElementById targets in app.js exist in the calculator page', () => {
  const html = readPage();
  const appJs = fs.readFileSync(appJsPath, 'utf8');

  const matches = [...appJs.matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g)];
  const queriedIds = matches.map(m => m[1]);

  const missingIds = [];
  for (const id of queriedIds) {
    const hasDoubleQuote = html.includes(`id="${id}"`);
    const hasSingleQuote = html.includes(`id='${id}'`);
    if (!hasDoubleQuote && !hasSingleQuote) {
      missingIds.push(id);
    }
  }

  assert.deepEqual(missingIds, [], `All queried IDs in app.js must exist in the calculator page. Missing: ${missingIds.join(', ')}`);
});

test('all data-i18n attributes in the calculator page exist in translations dictionary', () => {
  const html = readPage();
  const matches = [...html.matchAll(/data-i18n=['"]([^'"]+)['"]/g)];
  const keys = [...new Set(matches.map(m => m[1]))];

  for (const key of keys) {
    assert.ok(TRANSLATIONS.en[key], `Missing English translation for data-i18n="${key}"`);
    assert.ok(TRANSLATIONS.nl[key], `Missing Dutch translation for data-i18n="${key}"`);
  }
});

test('default calculation yields non-zero taxes and positive net disposable cash', () => {
  const res = calculateZZPTax({
    taxYear: 2026,
    calculationMode: 'hourly',
    hourlyRate: 135,
    billableHours: 1500,
    annualRevenue: 202500,
    operatingExpenses: 10000,
    aovInsurance: 5000,
    pensionContribution: 15000,
    hasUrencriterium: true,
    hasStartersaftrek: false
  });

  // Verify non-zero calculations (2026, corrected engine):
  // profit = 202500 - 10000 opex = 192500 (AOV is not a business cost)
  // after ZA 1200 = 191300; MKB 12.7% = 24295.10; taxable profit = 167004.90
  // Zvw = 4.85% x min(167004.90, 79409) = 3851.34
  // Box 1 income = 167004.90 - 5000 AOV - 15000 lijfrente = 147004.90
  // Bracket tax = 38883x35.75% + 39543x37.56% + 68578.90x49.50% = 62699.58
  // Tariefsaanpassing = 11.94% x min(1200 + 24295.10, 147004.90 + 25495.10 - 78426) = 3044.11
  // Gross Box 1 = 65743.69; AHK = 0 (income > 78426); arbeidskorting = 0 (192500 > 132920)
  // Net = 202500 - 10000 - 3851.34 - 65743.69 - 15000 - 5000 = 102904.97
  assert.equal(res.grossRevenue, 202500);
  assert.equal(res.totalExpenses, 10000);
  assert.equal(res.aovDeduction, 5000);
  assert.equal(res.profitBeforeDeductions, 192500);
  assert.equal(res.zelfstandigenaftrek, 1200);
  assert.equal(Math.round(res.mkbWinstvrijstelling), 24295);
  assert.equal(Math.round(res.taxableProfit), 167005);
  assert.equal(Math.round(res.zvwContribution), 3851);
  assert.equal(Math.round(res.taxableIncomeBox1), 147005);
  assert.equal(Math.round(res.tariefsaanpassing), 3044);
  assert.equal(Math.round(res.box1GrossTax), 65744);
  assert.equal(Math.round(res.finalBox1Tax), 65744);
  assert.equal(Math.round(res.netAnnual), 102905);
  assert.equal(Math.round(res.netMonthly), 8575);

  // Guarantee they are not zero
  assert.notEqual(res.finalBox1Tax, 0, 'Tax must not be zero for €202,500 revenue');
  assert.notEqual(res.netAnnual, 0, 'Annual Net Disposable Cash must not be zero');
  assert.ok(res.finalBox1Tax > 0);
  assert.ok(res.netAnnual > 0);
});

test('results table shows a personal deductions row (AOV + lijfrente) and expenses without AOV', () => {
  const html = readPage();
  const appJs = fs.readFileSync(appJsPath, 'utf8');

  assert.ok(html.includes('data-i18n="rowPersonalDeductions"'), 'the calculator page must use rowPersonalDeductions');
  assert.ok(/id="outPensionDed"/.test(html), 'outPensionDed row must still exist');
  assert.equal(TRANSLATIONS.en.rowPersonalDeductions, 'Personal deductions (AOV, lijfrente)');
  assert.equal(TRANSLATIONS.nl.rowPersonalDeductions, 'Persoonlijke aftrekposten (AOV, lijfrente)');
  assert.equal(TRANSLATIONS.en.periodExpensesLabel, 'Expenses');
  assert.equal(TRANSLATIONS.nl.periodExpensesLabel, 'Kosten');
  assert.ok(!/AOV/.test(TRANSLATIONS.en.rowExpenses), 'rowExpenses (en) must not mention AOV');
  assert.ok(!/AOV/.test(TRANSLATIONS.nl.rowExpenses), 'rowExpenses (nl) must not mention AOV');

  // Results row and distribution bar use the engine's personalDeductions (AOV + lijfrente).
  assert.match(appJs, /outPensionDed[^;]*formatDeduction\(res\.personalDeductions\)/);
  assert.match(appJs, /pensionShare\s*=[^;]*res\.personalDeductions/);
  assert.ok(!/aovDeduction\s*\+\s*res\.pensionDeduction|pensionDeduction\s*\+\s*res\.aovDeduction/.test(appJs),
    'app.js must not add aov + pension itself');
});

test('no outdated 2025 Zvw figures in UI text or README', () => {
  const readme = fs.readFileSync(path.resolve(__dirname, '../README.md'), 'utf8');
  const html = readPage();
  const texts = [html, readme, JSON.stringify(TRANSLATIONS)];
  for (const text of texts) {
    assert.ok(!/5[.,]32\s*%/.test(text), 'stale 5.32% Zvw rate found');
    assert.ok(!/75[.,]860/.test(text), 'stale EUR 75,860 Zvw cap found');
  }
  assert.ok(TRANSLATIONS.en.tipZvw.includes('5.26%') && TRANSLATIONS.en.tipZvw.includes('75,864'));
  assert.ok(TRANSLATIONS.nl.tipZvw.includes('5,26%') && TRANSLATIONS.nl.tipZvw.includes('75.864'));
});

// ---------------------------------------------------------------------------
// Task 2: tax year 2027. app.js runs against a minimal fake DOM built from the calculator page.
// ---------------------------------------------------------------------------

test('calculator template has taxYear2027 button and provisionalNote', () => {
  const html = readPage();
  assert.match(html, /<button[^>]*id="taxYear2027"[^>]*>2027<\/button>/);
  assert.match(html, /id="provisionalNote"[^>]*data-i18n="provisionalNote"/);
  const order = ['taxYear2027', 'taxYear2026', 'taxYear2025'].map(id => html.indexOf(`id="${id}"`));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'year buttons must be ordered 2027, 2026, 2025');
  // The note is year-neutral: it is right for any future year that has a provisional key.
  assert.match(TRANSLATIONS.en.provisionalNote, /^Provisional figures: the tax plan for this year is not final yet/);
  assert.match(TRANSLATIONS.nl.provisionalNote, /^Voorlopige cijfers: het belastingplan voor dit jaar is nog niet definitief/);
  assert.ok(!/2027/.test(TRANSLATIONS.en.provisionalNote + TRANSLATIONS.nl.provisionalNote));
});

function fakeElement(attrs) {
  const classes = new Set((attrs.class || '').split(/\s+/).filter(Boolean));
  const listeners = {};
  return {
    attrs,
    value: attrs.value ?? '',
    checked: 'checked' in attrs,
    innerText: '',
    title: '',
    style: {},
    dataset: { period: attrs['data-period'], rate: attrs['data-rate'] },
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      contains: c => classes.has(c)
    },
    getAttribute: name => attrs[name] ?? null,
    querySelector: () => null,
    addEventListener(type, fn) { listeners[type] = fn; },
    click() { return listeners.click?.({ currentTarget: this }); },
    fire(type) { return listeners[type]?.({ currentTarget: this }); }
  };
}

let bootCount = 0;
async function bootApp(hash = '', { pageLang, storedLang = null } = {}) {
  const html = readPage();
  const elements = [...html.matchAll(/<[a-zA-Z][^<>]*>/g)].map(([tag]) => {
    const attrs = {};
    for (const m of tag.replace(/^<\w+/, '').matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[m[1]] = m[2] ?? '';
    return fakeElement(attrs);
  });
  const byId = new Map(elements.filter(e => e.attrs.id).map(e => [e.attrs.id, e]));
  const handlers = {};
  const location = { hash, pathname: '/', href: 'http://localhost/' + hash };
  const globals = {
    document: {
      documentElement: pageLang ? { lang: pageLang } : {},
      getElementById: id => byId.get(id) ?? null,
      querySelectorAll: selector => {
        if (selector === '[data-i18n]') return elements.filter(e => 'data-i18n' in e.attrs);
        return elements.filter(e => e.classList.contains(selector.slice(1)));
      }
    },
    window: {
      location,
      history: { replaceState: (a, b, url) => { location.hash = url.startsWith('#') ? url : ''; } },
      addEventListener: (type, fn) => { handlers[type] = fn; }
    },
    localStorage: { getItem: () => storedLang, setItem: () => {} }
  };
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  await import(`../js/app.js?boot=${++bootCount}`);
  handlers.DOMContentLoaded();
  return { el: id => byId.get(id), location, handlers };
}

const euro = n => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const activeYears = app => SUPPORTED_YEARS.filter(y => app.el(`taxYear${y}`).classList.contains('active'));

test('app starts on the date-based default year; reset returns to it', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 5, 15).getTime() });
  const app = await bootApp();
  assert.deepEqual(activeYears(app), [2027]);
  app.el('taxYear2025').click();
  assert.deepEqual(activeYears(app), [2025]);
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: new Date(2027, 5, 15).getTime() });
  app.el('btnReset').click();
  assert.deepEqual(activeYears(app), [2027]);

  t.mock.timers.setTime(new Date(2026, 11, 5).getTime());
  const before = await bootApp();
  assert.deepEqual(activeYears(before), [2026]);
});

test('hash year= accepts every supported year; provisional note is hidden for every year with the real config', async () => {
  assert.deepEqual(TAX_CONFIG[2027].provisionalKeys, []);
  for (const year of SUPPORTED_YEARS) {
    const app = await bootApp(`#year=${year}`);
    assert.deepEqual(activeYears(app), [year]);
    assert.match(app.location.hash, new RegExp(`year=${year}`));
    assert.ok(app.el('provisionalNote').classList.contains('hidden'), `note for ${year}`);
  }
  const app = await bootApp('#year=2027&lang=nl');
  assert.equal(app.el('zaLabel').innerText, 'Geeft recht op €900 Zelfstandigenaftrek');
  assert.equal(app.el('startersaftrekSub').innerText, 'Extra €10 aftrek (eerste 3 jaar)');
  assert.equal(app.el('activeYearBadge').innerText, 'Belastingjaar 2027');
  app.el('taxYear2026').click();
  assert.ok(app.el('provisionalNote').classList.contains('hidden'));
  assert.equal(app.el('startersaftrekSub').innerText, 'Extra €2.123 aftrek (eerste 3 jaar)');
  app.el('taxYear2027').click();
  assert.ok(app.el('provisionalNote').classList.contains('hidden'));
});

test('provisional note shows only for a year that has a provisional key (mutated config)', async () => {
  // app.js imports the same tax-engine module instance, so this mutation is visible to it.
  const original = TAX_CONFIG[2027].provisionalKeys;
  TAX_CONFIG[2027].provisionalKeys = ['b1Limit', 'startersaftrek'];
  try {
    for (const year of SUPPORTED_YEARS) {
      const app = await bootApp(`#year=${year}`);
      assert.equal(app.el('provisionalNote').classList.contains('hidden'), year !== 2027, `note for ${year}`);
    }
    const app = await bootApp('#year=2026');
    assert.ok(app.el('provisionalNote').classList.contains('hidden'));
    app.el('taxYear2027').click();
    assert.ok(!app.el('provisionalNote').classList.contains('hidden'));
    app.el('taxYear2026').click();
    assert.ok(app.el('provisionalNote').classList.contains('hidden'));
  } finally {
    TAX_CONFIG[2027].provisionalKeys = original;
  }
  assert.deepEqual(TAX_CONFIG[2027].provisionalKeys, []);
});

test('period breakdown card shows personal deductions (AOV + lijfrente)', async () => {
  const html = readPage();
  assert.match(html, /data-i18n="periodPersonalLabel"/);
  assert.equal(TRANSLATIONS.en.periodPersonalLabel, 'Personal deductions (AOV, lijfrente)');
  assert.equal(TRANSLATIONS.nl.periodPersonalLabel, 'Persoonlijke aftrekposten (AOV, lijfrente)');
  const app = await bootApp('#year=2026&aov=6000&pension=12000&period=month');
  assert.equal(app.el('periodPersonal').innerText, '-' + euro(1500));
  assert.equal(app.el('outPensionDed').innerText, '-' + euro(18000));
  app.el('tabQuarter').click();
  assert.equal(app.el('periodPersonal').innerText, '-' + euro(4500));
});

test('UI text and README quote the 2027 figures', () => {
  const html = readPage();
  const readme = fs.readFileSync(path.resolve(__dirname, '../README.md'), 'utf8');
  assert.ok(TRANSLATIONS.en.tipZvw.includes('5.02%') && TRANSLATIONS.en.tipZvw.includes('82,543'));
  assert.ok(TRANSLATIONS.nl.tipZvw.includes('5,02%') && TRANSLATIONS.nl.tipZvw.includes('82.543'));
  for (const lang of ['en', 'nl']) {
    assert.match(TRANSLATIONS[lang].tipZA, /€900/);
    assert.match(TRANSLATIONS[lang].tipStarters, /€10\b/);
    assert.match(TRANSLATIONS[lang].footerDisclaimer, /2027/);
  }
  assert.ok(html.includes('82,543'));
  assert.match(readme, /\| Parameter \|[^\n]*2027/);
  assert.match(readme, /Tariefsaanpassing:\*\*[^\n]*startersaftrek/);
});

// ---------------------------------------------------------------------------
// Task 3: the calculator is rendered per language at /en/ and /nl/.
// ---------------------------------------------------------------------------

test('page language (<html lang>) beats hash and localStorage; hash lang= is rewritten', async () => {
  const app = await bootApp('#lang=en&year=2026&rate=85', { pageLang: 'nl', storedLang: 'en' });
  assert.match(app.location.hash, /lang=nl/);
  assert.match(app.location.hash, /rate=85/);
  assert.equal(app.el('activeYearBadge').innerText, 'Belastingjaar 2026');
  // without a page language the old order still works (hash beats localStorage)
  const legacy = await bootApp('#lang=nl', { storedLang: 'en' });
  assert.match(legacy.location.hash, /lang=nl/);
});

test('language links are <a> elements that keep the current hash', async () => {
  const html = readPage();
  assert.match(html, /<a [^>]*id="langEN"[^>]*href="/);
  assert.match(html, /<a [^>]*id="langNL"[^>]*href="/);
  const app = await bootApp('#year=2025&rate=99', { pageLang: 'en' });
  const en = app.el('langEN');
  const nl = app.el('langNL');
  const enBase = en.attrs.href.split('#')[0];
  const nlBase = nl.attrs.href.split('#')[0];
  assert.ok(nl.href.startsWith(nlBase + '#'), `NL link ${nl.href} keeps its page path`);
  assert.match(nl.href, /lang=nl/);
  assert.match(nl.href, /year=2025/);
  assert.match(nl.href, /rate=99/);
  assert.ok(en.href.startsWith(enBase + '#'));
  assert.match(en.href, /lang=en/);
  app.el('taxYear2027').click();
  assert.match(nl.href, /year=2027/, 'link follows later changes');
});

test('language switch keeps the automatic urencriterium (uc only travels after a manual change)', async () => {
  const en = await bootApp('', { pageLang: 'en' });
  assert.equal(en.el('urencriterium').checked, true, 'default hours meet the urencriterium');
  const nlHref = en.el('langNL').href;
  assert.doesNotMatch(nlHref, /[#&]uc=/, `untouched checkbox must not be copied: ${nlHref}`);

  // Boot the NL page from the link hash, then drop the hours below 1225.
  const nl = await bootApp('#' + nlHref.split('#')[1], { pageLang: 'nl' });
  nl.el('billableHours').value = '800';
  nl.el('billableHours').fire('input');
  assert.equal(nl.el('urencriterium').checked, false, 'auto urencriterium still follows the hours');
  assert.doesNotMatch(nl.location.hash, /[#&]uc=/);

  // After a manual change the choice travels with the link.
  en.el('urencriterium').checked = false;
  en.el('urencriterium').fire('change');
  assert.match(en.el('langNL').href, /uc=0/);
  const nl2 = await bootApp('#' + en.el('langNL').href.split('#')[1], { pageLang: 'nl' });
  nl2.el('billableHours').value = '1500';
  nl2.el('billableHours').fire('input');
  assert.equal(nl2.el('urencriterium').checked, false, 'manual choice is kept on the other page');
});

test('reset uses the default year at reset time, not at load time', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: new Date(2027, 3, 30).getTime() });
  const app = await bootApp('', { pageLang: 'en' });
  assert.deepEqual(activeYears(app), [2026]);
  t.mock.timers.setTime(new Date(2027, 4, 2).getTime());
  app.el('btnReset').click();
  assert.deepEqual(activeYears(app), [2027]);
});

test('editing the URL hash updates the calculator without a reload', async () => {
  const app = await bootApp('#year=2026&rate=135&hours=1500', { pageLang: 'en' });
  assert.deepEqual(activeYears(app), [2026]);
  app.location.hash = '#year=2027&rate=135&hours=1500';
  app.handlers.hashchange();
  assert.deepEqual(activeYears(app), [2027]);
  assert.match(app.location.hash, /year=2027/);
});

test('footer disclaimer says the 2027 figures follow the adopted Belastingplan 2027 and the 2027 tables', () => {
  assert.match(TRANSLATIONS.en.footerDisclaimer, /The 2027 figures follow the Belastingplan 2027, adopted on 15 December 2026, and the Belastingdienst 2027 tables\./);
  assert.match(TRANSLATIONS.nl.footerDisclaimer, /De cijfers voor 2027 volgen het Belastingplan 2027, aangenomen op 15 december 2026, en de tabellen 2027 van de Belastingdienst\./);
  for (const lang of ['en', 'nl']) {
    assert.ok(!/can still change|nog veranderen|wetsvoorstel/i.test(TRANSLATIONS[lang].footerDisclaimer), `${lang}: no provisional wording`);
  }
});

// ---------------------------------------------------------------------------
// Task 4: deferred findings.
// ---------------------------------------------------------------------------

test('hash holds uc only after a manual change, so a reload keeps the automatic urencriterium', async () => {
  const app = await bootApp('', { pageLang: 'en' });
  assert.doesNotMatch(app.location.hash, /[#&]uc=/);

  // Reload (or open a shared link) of the untouched calculator.
  const reloaded = await bootApp(app.location.hash, { pageLang: 'en' });
  reloaded.el('billableHours').value = '800';
  reloaded.el('billableHours').fire('input');
  assert.equal(reloaded.el('urencriterium').checked, false, 'still automatic after a reload');

  // A manual choice is written and survives a reload.
  reloaded.el('urencriterium').checked = true;
  reloaded.el('urencriterium').fire('change');
  assert.match(reloaded.location.hash, /[#&]uc=1/);
  const again = await bootApp(reloaded.location.hash, { pageLang: 'en' });
  assert.equal(again.el('urencriterium').checked, true, 'manual choice is kept at 800 hours');
  assert.match(again.location.hash, /[#&]uc=1/);
});

test('Zvw tooltip title is in the app language', async () => {
  const en = await bootApp('#year=2026', { pageLang: 'en' });
  assert.equal(en.el('zvwTooltip').title, 'Applied up to €79.409 cap. Max contribution: €3.851');
  const nl = await bootApp('#year=2026', { pageLang: 'nl' });
  assert.equal(nl.el('zvwTooltip').title, 'Geldt tot een grondslag van €79.409. Maximale bijdrage: €3.851');
});
