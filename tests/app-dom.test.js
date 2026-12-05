// tests/app-dom.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateZZPTax } from '../js/tax-engine.js';
import { TRANSLATIONS } from '../js/i18n.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.resolve(__dirname, '../index.html');
const appJsPath = path.resolve(__dirname, '../js/app.js');

test('all getElementById targets in app.js exist in index.html', () => {
  const html = fs.readFileSync(htmlPath, 'utf8');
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

  assert.deepEqual(missingIds, [], `All queried IDs in app.js must exist in index.html. Missing: ${missingIds.join(', ')}`);
});

test('all data-i18n attributes in index.html exist in translations dictionary', () => {
  const html = fs.readFileSync(htmlPath, 'utf8');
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
  const html = fs.readFileSync(htmlPath, 'utf8');
  const appJs = fs.readFileSync(appJsPath, 'utf8');

  assert.ok(html.includes('data-i18n="rowPersonalDeductions"'), 'index.html must use rowPersonalDeductions');
  assert.ok(/id="outPensionDed"/.test(html), 'outPensionDed row must still exist');
  assert.equal(TRANSLATIONS.en.rowPersonalDeductions, 'Personal deductions (AOV, lijfrente)');
  assert.equal(TRANSLATIONS.nl.rowPersonalDeductions, 'Persoonlijke aftrekposten (AOV, lijfrente)');
  assert.equal(TRANSLATIONS.en.periodExpensesLabel, 'Expenses');
  assert.equal(TRANSLATIONS.nl.periodExpensesLabel, 'Kosten');
  assert.ok(!/AOV/.test(TRANSLATIONS.en.rowExpenses), 'rowExpenses (en) must not mention AOV');
  assert.ok(!/AOV/.test(TRANSLATIONS.nl.rowExpenses), 'rowExpenses (nl) must not mention AOV');

  // Results row shows aov + pension; distribution bar groups AOV with pension.
  assert.match(appJs, /outPensionDed[\s\S]{0,120}aovDeduction[\s\S]{0,40}pensionDeduction|outPensionDed[\s\S]{0,120}pensionDeduction[\s\S]{0,40}aovDeduction/);
  assert.match(appJs, /pensionShare\s*=[^;]*aovDeduction/);
});

test('no outdated 2025 Zvw figures in UI text or README', () => {
  const readme = fs.readFileSync(path.resolve(__dirname, '../README.md'), 'utf8');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const texts = [html, readme, JSON.stringify(TRANSLATIONS)];
  for (const text of texts) {
    assert.ok(!/5[.,]32\s*%/.test(text), 'stale 5.32% Zvw rate found');
    assert.ok(!/75[.,]860/.test(text), 'stale EUR 75,860 Zvw cap found');
  }
  assert.ok(TRANSLATIONS.en.tipZvw.includes('5.26%') && TRANSLATIONS.en.tipZvw.includes('75,864'));
  assert.ok(TRANSLATIONS.nl.tipZvw.includes('5,26%') && TRANSLATIONS.nl.tipZvw.includes('75.864'));
});
