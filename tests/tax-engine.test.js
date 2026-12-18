// tests/tax-engine.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateZZPTax, TAX_CONFIG, SUPPORTED_YEARS, defaultTaxYear } from '../js/tax-engine.js';

test('calculates 2026 tax correctly with standard inputs', () => {
  const result = calculateZZPTax({
    taxYear: 2026,
    hourlyRate: 135,
    billableHours: 1500,
    operatingExpenses: 10000,
    aovInsurance: 5000,
    pensionContribution: 15000,
    hasUrencriterium: true,
    hasStartersaftrek: false
  });

  assert.equal(result.grossRevenue, 202500);
  // AOV (5000) is a personal deduction, not a business cost.
  assert.equal(result.totalExpenses, 10000);
  assert.equal(result.aovDeduction, 5000);
  assert.equal(result.profitBeforeDeductions, 192500);
  assert.equal(result.zelfstandigenaftrek, 1200);
  assert.equal(result.startersaftrek, 0);
  assert.equal(result.profitAfterEntrepreneurDeductions, 191300);
  // MKB 12.7% of 191300 = 24295.10
  assert.equal(Math.round(result.mkbWinstvrijstelling), 24295);
  assert.equal(Math.round(result.taxableProfit), 167005);
  // Zvw 4.85% of min(167004.90, 79409) = 3851.34
  assert.equal(Math.round(result.zvwContribution), 3851);
  // Taxable Box 1 = 167004.90 - 5000 (AOV) - 15000 (lijfrente) = 147004.90
  assert.equal(Math.round(result.taxableIncomeBox1), 147005);
  assert.ok(result.finalBox1Tax > 50000);
  assert.ok(result.netAnnual > 80000);
  assert.ok(result.netMonthly > 6000);
});

test('handles 2025 tax year with higher zelfstandigenaftrek', () => {
  const result = calculateZZPTax({
    taxYear: 2025,
    hourlyRate: 100,
    billableHours: 1400,
    operatingExpenses: 5000,
    aovInsurance: 2000,
    pensionContribution: 5000,
    hasUrencriterium: true,
    hasStartersaftrek: true
  });

  assert.equal(result.zelfstandigenaftrek, 2470);
  assert.equal(result.startersaftrek, 2123);
  assert.ok(result.grossRevenue === 140000);
});

test('zeroes out entrepreneur deductions if urencriterium is false', () => {
  const result = calculateZZPTax({
    taxYear: 2026,
    hourlyRate: 100,
    billableHours: 800,
    operatingExpenses: 5000,
    aovInsurance: 0,
    pensionContribution: 0,
    hasUrencriterium: false,
    hasStartersaftrek: true
  });

  assert.equal(result.zelfstandigenaftrek, 0);
  assert.equal(result.startersaftrek, 0);
});

test('handles zero revenue and expenses greater than revenue safely without NaN', () => {
  const result = calculateZZPTax({
    taxYear: 2026,
    hourlyRate: 0,
    billableHours: 0,
    operatingExpenses: 5000,
    aovInsurance: 1000,
    pensionContribution: 0,
    hasUrencriterium: false,
    hasStartersaftrek: false
  });

  assert.equal(result.grossRevenue, 0);
  assert.equal(result.profitBeforeDeductions, 0);
  assert.equal(result.taxableIncomeBox1, 0);
  assert.equal(result.finalBox1Tax, 0);
  assert.equal(result.zvwContribution, 0);
  assert.equal(result.netAnnual, -6000);
});

test('verifies breakdown periods match expected dividers', () => {
  const result = calculateZZPTax({
    taxYear: 2026,
    hourlyRate: 100,
    billableHours: 1200,
    operatingExpenses: 0,
    aovInsurance: 0,
    pensionContribution: 0,
    hasUrencriterium: true,
    hasStartersaftrek: false
  });

  assert.equal(result.breakdownPeriods.year.revenue, result.grossRevenue);
  assert.equal(result.breakdownPeriods.month.revenue, result.grossRevenue / 12);
  assert.equal(result.breakdownPeriods.quarter.revenue, result.grossRevenue / 4);
  assert.equal(result.breakdownPeriods.hour.revenue, 100);
});

test('2025 arbeidskorting transitions smoothly without cliff above 127916', () => {
  const credit128000 = TAX_CONFIG[2025].calculateArbeidskorting(128000);
  assert.ok(credit128000 > 0, 'Arbeidskorting should be > 0 at 128,000 in 2025');
  assert.ok(credit128000 <= 150, 'Arbeidskorting should be <= 150 at 128,000 in 2025');

  const credit131000 = TAX_CONFIG[2025].calculateArbeidskorting(131000);
  assert.equal(credit131000, 0, 'Arbeidskorting should reach 0 once fully tapered');
});

test('enforces exact Zvw caps for 2025 and 2026 at high profit', () => {
  const res2025 = calculateZZPTax({
    taxYear: 2025,
    calculationMode: 'annual',
    annualRevenue: 200000,
    operatingExpenses: 0,
    aovInsurance: 0,
    pensionContribution: 0,
    hasUrencriterium: false,
    hasStartersaftrek: false
  });
  // Max cap 75864 * 0.0526 = 3990.4464 (official 2025: 5.26% up to EUR 75,864)
  assert.equal(Math.round(res2025.zvwContribution), Math.round(75864 * 0.0526));

  const res2026 = calculateZZPTax({
    taxYear: 2026,
    calculationMode: 'annual',
    annualRevenue: 200000,
    operatingExpenses: 0,
    aovInsurance: 0,
    pensionContribution: 0,
    hasUrencriterium: false,
    hasStartersaftrek: false
  });
  // Max cap 79409 * 0.0485 = 3851.3365
  assert.equal(Math.round(res2026.zvwContribution), Math.round(79409 * 0.0485));
});

test('partially caps startersaftrek when profit is less than total allowances', () => {
  const result = calculateZZPTax({
    taxYear: 2025,
    calculationMode: 'annual',
    annualRevenue: 3000,
    operatingExpenses: 0,
    aovInsurance: 0,
    pensionContribution: 0,
    hasUrencriterium: true,
    hasStartersaftrek: true
  });
  // Profit = 3000. ZA = 2470. Remaining for starters = 530. Total deduction = 3000.
  assert.equal(result.zelfstandigenaftrek, 2470);
  assert.equal(result.startersaftrek, 530);
  assert.equal(result.profitAfterEntrepreneurDeductions, 0);
});

// ---------------------------------------------------------------------------
// Official-value checks (Task 1). Sources are listed in js/tax-engine.js.
// ---------------------------------------------------------------------------

test('2025 config matches official values', () => {
  const c = TAX_CONFIG[2025];
  assert.equal(c.b1Limit, 38441);
  assert.equal(c.b2Limit, 76817);
  assert.equal(c.r1, 0.3582);
  assert.equal(c.r2, 0.3748);
  assert.equal(c.r3, 0.4950);
  assert.equal(c.mkbRate, 0.127);
  assert.equal(c.zelfstandigenaftrek, 2470);
  assert.equal(c.startersaftrek, 2123);
  assert.equal(c.zvwRate, 0.0526); // was 0.0532
  assert.equal(c.zvwCap, 75864);   // was 75860
  assert.equal(c.maxAlgemeneHeffingskorting, 3068);
  assert.equal(c.ahkThreshold, 28406);
  assert.equal(c.ahkRate, 0.06337);
  assert.equal(c.tariefsaanpassingRate, 0.1202);
});

test('2026 config matches official values', () => {
  const c = TAX_CONFIG[2026];
  assert.equal(c.b1Limit, 38883);
  assert.equal(c.b2Limit, 78426);
  assert.equal(c.r1, 0.3575);
  assert.equal(c.r2, 0.3756);
  assert.equal(c.r3, 0.4950);
  assert.equal(c.mkbRate, 0.127);
  assert.equal(c.zelfstandigenaftrek, 1200);
  assert.equal(c.startersaftrek, 2123);
  assert.equal(c.zvwRate, 0.0485);
  assert.equal(c.zvwCap, 79409);
  assert.equal(c.maxAlgemeneHeffingskorting, 3115);
  assert.equal(c.ahkThreshold, 29736);
  assert.equal(c.ahkRate, 0.06398);
  assert.equal(c.tariefsaanpassingRate, 0.1194);
});

test('arbeidskorting 2025 and 2026 match official bracket points', () => {
  // [arbeidsinkomen, official arbeidskorting] at each bracket boundary.
  const points = {
    2025: [[0, 0], [12169, 980], [26288, 5220], [43071, 5599], [129078, 0], [200000, 0]],
    2026: [[0, 0], [11965, 996], [25845, 5300], [45592, 5685], [132920, 0], [200000, 0]]
  };
  for (const year of [2025, 2026]) {
    for (const [income, expected] of points[year]) {
      const got = TAX_CONFIG[year].calculateArbeidskorting(income);
      assert.ok(Math.abs(got - expected) <= 1, `${year} arbeidskorting(${income}) = ${got}, expected ${expected}`);
    }
  }
});

test('arbeidskorting uses profit before ondernemersaftrek and MKB (arbeidsinkomen)', () => {
  // 2026, profit 30000, ZA on. Arbeidsinkomen = 30000 (not 28800 and not after MKB).
  // Official: 5300 + 1.950% x (30000 - 25845) = 5381.02
  const res = calculateZZPTax({
    taxYear: 2026, calculationMode: 'annual', annualRevenue: 30000,
    operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0,
    hasUrencriterium: true, hasStartersaftrek: false
  });
  assert.ok(Math.abs(res.arbeidskorting - 5381.02) < 0.01, `arbeidskorting ${res.arbeidskorting}`);
});

test('tariefsaanpassing limits ondernemersaftrek and MKB benefit to the bracket-2 rate', () => {
  // 2026, profit 100000, ZA on.
  // ZA 1200 -> 98800; MKB 12.7% = 12547.60; taxable 86252.40.
  // Restricted deductions = 1200 + 12547.60 = 13747.60.
  // Test amount = 86252.40 + 13747.60 - 78426 = 21574 > 13747.60, so base = 13747.60.
  // Tariefsaanpassing = 13747.60 x 11.94% = 1641.46
  const res = calculateZZPTax({
    taxYear: 2026, calculationMode: 'annual', annualRevenue: 100000,
    operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0,
    hasUrencriterium: true, hasStartersaftrek: false
  });
  assert.ok(Math.abs(res.tariefsaanpassing - 1641.46) < 0.01, `tariefsaanpassing ${res.tariefsaanpassing}`);

  // Only the part above the bracket-2 limit: 2026, profit 80000, ZA on.
  // 78800 -> MKB 10007.60 -> taxable 68792.40; restricted 11207.60;
  // test amount = 68792.40 + 11207.60 - 78426 = 1574 -> 1574 x 11.94% = 187.94
  const mid = calculateZZPTax({
    taxYear: 2026, calculationMode: 'annual', annualRevenue: 80000,
    operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0,
    hasUrencriterium: true, hasStartersaftrek: false
  });
  assert.ok(Math.abs(mid.tariefsaanpassing - 187.94) < 0.01, `tariefsaanpassing ${mid.tariefsaanpassing}`);

  // Below the bracket-2 limit there is no adjustment.
  const low = calculateZZPTax({
    taxYear: 2026, calculationMode: 'annual', annualRevenue: 60000,
    operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0,
    hasUrencriterium: true, hasStartersaftrek: false
  });
  assert.equal(low.tariefsaanpassing, 0);
});

test('AOV is a personal deduction, not a business cost', () => {
  const res = calculateZZPTax({
    taxYear: 2026, calculationMode: 'annual', annualRevenue: 100000,
    operatingExpenses: 10000, aovInsurance: 5000, pensionContribution: 3000,
    hasUrencriterium: true, hasStartersaftrek: false
  });
  assert.equal(res.profitBeforeDeductions, 90000);
  assert.equal(res.operatingExpenses, 10000);
  assert.equal(res.totalExpenses, 10000);
  assert.equal(res.aovDeduction, 5000);
  assert.equal(res.pensionDeduction, 3000);
  // 90000 - 1200 = 88800; MKB 11277.60; taxable profit 77522.40
  assert.ok(Math.abs(res.taxableProfit - 77522.4) < 0.001);
  assert.ok(Math.abs(res.taxableIncomeBox1 - (res.taxableProfit - 5000 - 3000)) < 0.001);
  // Zvw bijdrage-inkomen = belastbare winst uit onderneming (art. 43 Zvw);
  // AOV and lijfrente (uitgaven voor inkomensvoorzieningen) do not lower it.
  assert.ok(Math.abs(res.zvwContribution - Math.min(res.taxableProfit, 79409) * 0.0485) < 0.001);
  // Net = revenue - opex - zvw - tax - pension - aov
  const expectedNet = 100000 - 10000 - res.zvwContribution - res.finalBox1Tax - 3000 - 5000;
  assert.ok(Math.abs(res.netAnnual - expectedNet) < 0.001);
  // Period breakdown: expenses without AOV, AOV separate
  assert.equal(res.breakdownPeriods.year.expenses, 10000);
  assert.equal(res.breakdownPeriods.year.aov, 5000);
  assert.equal(res.breakdownPeriods.month.aov, 5000 / 12);
});

test('no NaN for zero and negative-profit inputs', () => {
  const cases = [
    { taxYear: 2026, calculationMode: 'hourly', hourlyRate: 0, billableHours: 0, annualRevenue: 0,
      operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0, hasUrencriterium: true, hasStartersaftrek: true },
    { taxYear: 2025, calculationMode: 'annual', annualRevenue: 20000,
      operatingExpenses: 50000, aovInsurance: 2000, pensionContribution: 1000, hasUrencriterium: true, hasStartersaftrek: true },
    { taxYear: 2026, calculationMode: 'annual', annualRevenue: 20000,
      operatingExpenses: 50000, aovInsurance: 0, pensionContribution: 0, hasUrencriterium: false, hasStartersaftrek: false },
    {}
  ];
  // Fields that may legitimately be negative (cash result after costs).
  const signed = new Set(['netAnnual', 'netMonthly', 'netWeekly', 'netDaily', 'netHourly', 'netMargin', 'net']);
  for (const input of cases) {
    const res = calculateZZPTax(input);
    for (const [key, value] of Object.entries(res)) {
      if (typeof value !== 'number') continue;
      assert.ok(Number.isFinite(value), `${key} must be finite, got ${value}`);
      if (!signed.has(key)) assert.ok(value >= 0, `${key} must be >= 0, got ${value}`);
    }
    for (const [period, row] of Object.entries(res.breakdownPeriods)) {
      for (const [key, value] of Object.entries(row)) {
        assert.ok(Number.isFinite(value), `${period}.${key} must be finite, got ${value}`);
        if (!signed.has(key)) assert.ok(value >= 0, `${period}.${key} must be >= 0, got ${value}`);
      }
    }
  }
});

// ---------------------------------------------------------------------------
// Tax year 2027 (Task 2). Sources and final/provisional status: js/tax-engine.js.
// ---------------------------------------------------------------------------

test('2027 config has every 2026 key plus provisionalKeys', () => {
  const keys2026 = Object.keys(TAX_CONFIG[2026]).sort();
  const keys2027 = Object.keys(TAX_CONFIG[2027]).sort();
  assert.deepEqual(keys2027, keys2026);
  assert.ok(keys2027.includes('provisionalKeys'));
  assert.deepEqual(TAX_CONFIG[2025].provisionalKeys, []);
  assert.deepEqual(TAX_CONFIG[2026].provisionalKeys, []);
  assert.deepEqual(SUPPORTED_YEARS, [2025, 2026, 2027]);
});

test('2027 values match sources', () => {
  const c = TAX_CONFIG[2027];
  assert.equal(c.year, 2027);
  // Belastingplan 2027 as adopted by the Eerste Kamer on 2026-12-15 (EK 37022). 35.84% = 8.19% tax + 27.65% premiums.
  assert.equal(c.b1Limit, 39337);
  assert.equal(c.b2Limit, 80819);
  assert.equal(c.r1, 0.3584);
  assert.equal(c.r2, 0.3802);
  assert.equal(c.r3, 0.4950);
  assert.equal(c.mkbRate, 0.127);
  assert.equal(c.zelfstandigenaftrek, 900);
  assert.equal(c.startersaftrek, 10);
  // Staatscourant 2026, 39593
  assert.equal(c.zvwRate, 0.0502);
  assert.equal(c.zvwCap, 82543);
  assert.equal(c.maxAlgemeneHeffingskorting, 3164);
  assert.equal(c.ahkThreshold, 30910);
  assert.equal(c.ahkRate, 0.0634); // published in the AHK 2027 table (tabel-algemene-heffingskorting-2027)
  assert.equal(c.tariefsaanpassingRate, 0.1148);
  // Arbeidskorting 2027: tabel-arbeidskorting-2027 (Belastingdienst).
  const ak = c.calculateArbeidskorting;
  assert.equal(ak(0), 0);
  assert.equal(ak(-100), 0);
  const near = (got, want, msg) => assert.ok(Math.abs(got - want) < 1, `${msg}: got ${got}, want ${want}`);
  near(ak(12438), 1029, 'at 12438');
  near(ak(26865), 5400, 'at 26865');
  near(ak(47784), 5791, 'at 47784');
  near(ak(100000), 5791 - 0.0651 * 52216, 'at 100000');
  assert.ok(ak(136740) >= 0 && ak(136740) <= 1, `at 136740: ${ak(136740)}`);
  assert.equal(ak(136741), 0);
  assert.equal(ak(200000), 0);
  for (const e of [12438, 26865, 47784]) {
    assert.ok(Math.abs(ak(e + 0.01) - ak(e)) < 1, `continuity at ${e}`);
  }
});

test('AHK phase-out rate ends the credit where the top bracket starts, every year', () => {
  for (const year of SUPPORTED_YEARS) {
    const c = TAX_CONFIG[year];
    const zeroAt = c.ahkThreshold + c.maxAlgemeneHeffingskorting / c.ahkRate;
    assert.ok(Math.abs(zeroAt - c.b2Limit) < 10, `${year}: AHK reaches zero at ${zeroAt}, top bracket starts at ${c.b2Limit}`);
  }
});

test('2027 provisionalKeys is empty: every 2027 figure is final', () => {
  assert.deepEqual(TAX_CONFIG[2027].provisionalKeys, []);
});

test('calculates a 2027 example with the 2027 values', () => {
  const res = calculateZZPTax({
    taxYear: 2027, calculationMode: 'annual', annualRevenue: 100000,
    operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0,
    hasUrencriterium: true, hasStartersaftrek: true
  });
  // 100000 - 900 - 10 = 99090; MKB 12584.43; taxable 86505.57
  assert.equal(res.inputs.taxYear, 2027);
  assert.ok(Math.abs(res.taxableProfit - 86505.57) < 0.001);
  assert.ok(Math.abs(res.zvwContribution - 82543 * 0.0502) < 0.001);
  // brackets 14098.38 + 15771.46 + 2814.85 = 32684.69; tariefsaanpassing 13494.43 x 11.48% = 1549.16
  assert.ok(Math.abs(res.box1BracketTax - 32684.69) < 0.01, `bracket ${res.box1BracketTax}`);
  assert.ok(Math.abs(res.tariefsaanpassing - 1549.16) < 0.01, `ta ${res.tariefsaanpassing}`);
  assert.equal(res.algemeneHeffingskorting, 0);
  // arbeidskorting 2027 at 100000: 5791 - 6.51% x 52216 = 2391.74
  assert.ok(Math.abs(res.finalBox1Tax - 31842.11) < 0.01, `tax ${res.finalBox1Tax}`);
  assert.ok(Math.abs(res.netAnnual - 64014.23) < 0.01, `net ${res.netAnnual}`);
});

test('defaultTaxYear boundary', () => {
  assert.equal(defaultTaxYear(new Date(2027, 3, 30, 23, 59)), 2026);
  assert.equal(defaultTaxYear(new Date(2027, 4, 1, 0, 0)), 2027);
  assert.equal(defaultTaxYear(new Date(2026, 11, 5)), 2026);
  assert.equal(defaultTaxYear(new Date(2028, 0, 1)), 2027);
});

test('invalid taxYear falls back to defaultTaxYear', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 5, 15).getTime() });
  for (const taxYear of [undefined, 1999, 2028, '2025']) {
    assert.equal(calculateZZPTax({ taxYear }).inputs.taxYear, 2027, `taxYear ${taxYear}`);
  }
  for (const taxYear of SUPPORTED_YEARS) {
    assert.equal(calculateZZPTax({ taxYear }).inputs.taxYear, taxYear);
  }
  t.mock.timers.setTime(new Date(2027, 0, 15).getTime());
  assert.equal(calculateZZPTax({ taxYear: 1999 }).inputs.taxYear, 2026);
});

test('tariefsaanpassing 2025 uses 12.02%', () => {
  // 2025, profit 100000, ZA on: 97530 -> MKB 12386.31 -> taxable 85143.69
  // restricted 14856.31; 85143.69 + 14856.31 - 76817 > restricted -> 14856.31 x 12.02% = 1785.73
  const res = calculateZZPTax({
    taxYear: 2025, calculationMode: 'annual', annualRevenue: 100000,
    operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0,
    hasUrencriterium: true, hasStartersaftrek: false
  });
  assert.ok(Math.abs(res.tariefsaanpassing - 1785.73) < 0.01, `tariefsaanpassing ${res.tariefsaanpassing}`);
});

test('tariefsaanpassing counts startersaftrek as a reduced deduction', () => {
  // 2026, profit 100000, ZA + SA: 96677 -> MKB 12277.98 -> taxable 84399.02
  // restricted 1200 + 2123 + 12277.98 = 15600.98 -> x 11.94% = 1862.76
  const res = calculateZZPTax({
    taxYear: 2026, calculationMode: 'annual', annualRevenue: 100000,
    operatingExpenses: 0, aovInsurance: 0, pensionContribution: 0,
    hasUrencriterium: true, hasStartersaftrek: true
  });
  assert.equal(res.startersaftrek, 2123);
  assert.ok(Math.abs(res.tariefsaanpassing - 1862.76) < 0.01, `tariefsaanpassing ${res.tariefsaanpassing}`);
});

test('every period: revenue - expenses - Zvw - tax - personal deductions = net', () => {
  for (const taxYear of SUPPORTED_YEARS) {
    const res = calculateZZPTax({
      taxYear, calculationMode: 'hourly', hourlyRate: 135, billableHours: 1500,
      operatingExpenses: 10000, aovInsurance: 5000, pensionContribution: 15000, hasUrencriterium: true
    });
    for (const [period, p] of Object.entries(res.breakdownPeriods)) {
      const net = p.revenue - p.expenses - p.zvw - p.tax - (p.aov + p.pension);
      assert.ok(Math.abs(net - p.net) < 1e-6, `${taxYear} ${period}: ${net} != ${p.net}`);
    }
  }
});
