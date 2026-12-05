/**
 * Calculator defaults, shared by the browser app (js/app.js) and the site build (build.js).
 * The tax year default is not here: it depends on the date, see defaultTaxYear() in tax-engine.js.
 * templates/calculator.html uses the same values for its input fields (checked by tests/build.test.js).
 */
export const CALCULATOR_DEFAULTS = Object.freeze({
  calculationMode: 'hourly',
  hourlyRate: 135,
  billableHours: 1500,
  annualRevenue: 202500,
  expenses: 10000,
  aov: 5000,
  pension: 15000,
  urencriterium: true,
  startersaftrek: false
});

/** Hours per year for the urencriterium. The calculator ticks it automatically from this many hours. */
export const URENCRITERIUM_HOURS = 1225;

/** The urencriterium box as the calculator sets it when the user has not changed it. */
export function defaultUrencriterium(billableHours) {
  return billableHours >= URENCRITERIUM_HOURS;
}
