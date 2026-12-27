#!/usr/bin/env node
/**
 * Dependency-free static site build. `node build.js` writes the bilingual site into dist/.
 *
 * Inputs (all paths relative to `root`):
 *   site.json               baseUrl, site names, contactEmail, calculator title/description, nav
 *   templates/layout.html   shared page shell (tokens %%NAME%%, filled here)
 *   templates/calculator.html  calculator body; data-i18n text is pre-rendered per language
 *   templates/redirect.html root page: JS redirect to /en/ or /nl/ that keeps the #hash
 *   <contentDir>/{en,nl}/*.html  fragments: `<!--meta {JSON} -->` followed by HTML
 *   <partnersFile>          bank partners (partners.json), see below
 *
 * Fragment meta: { pairId, slug, type: "guide"|"page", title, description, h1, lastChecked,
 *   related?: [pairId], faq?: [{ q, a }] }. Guides → /en/guides/<slug>/, /nl/gidsen/<slug>/;
 *   pages → /en/<slug>/, /nl/<slug>/. Pages with the same pairId are hreflang pairs.
 *
 * Generated from the guide fragments: an index per language (/en/guides/, /nl/gidsen/, pairId
 *   "guides") that lists every guide in GUIDE_ORDER, and a block below the calculator that links
 *   the KEY_GUIDES and the index. Their texts are in UI.
 *
 * Placeholders in fragments (body and meta text) and templates:
 *   {{base}}                         path of site.json baseUrl (e.g. /dutch-zzp-tax-calculator)
 *   {{calc year=2026 rate=85 … field=netAnnual}}  calculateZZPTax result, € in the page language
 *   {{cfg year=2027 key=zelfstandigenaftrek}}      TAX_CONFIG value (€, or % for rates)
 *   Provisional values get " (provisional)" / " (voorlopig)": a cfg value when its key is in
 *   provisionalKeys, a calc result when a key it depends on is (see FIELD_CONFIG_KEYS).
 *
 * Partner markers in fragment bodies:
 *   <!-- partners:cards ids="bunq,finom" -->  cards for these partners
 *   <!-- partners:table -->                   comparison table of all active partners
 *   <!-- partners:disclosure -->              names of the active partners with a paid link, or a
 *                                             sentence that there are none (for the disclosure page)
 *   Any other comment that starts with "partner" fails the build. Both blocks sort by priority and
 *   leave out inactive partners. A link is paid (rel="sponsored") only when url is set and
 *   disclosureType is not "none". An unpaid partner stays in the cards and the table but gets no
 *   link at all (fallbackUrl is only used to spot hand-typed links). Before its first partner block
 *   a page gets one disclosure line (only with paid links) and one note with the ranking criteria,
 *   including the rankingNote of the partners shown. A partner with verified: false shows
 *   "prices not confirmed" instead of its check date.
 *   A hand-typed link to a partner's site fails the build: only markers follow partners.json.
 *   Exception: a citation <a data-cite href="…">, which always gets rel="noopener".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateZZPTax, defaultTaxYear, SUPPORTED_YEARS, TAX_CONFIG } from './js/tax-engine.js';
import { TRANSLATIONS } from './js/i18n.js';
import { CALCULATOR_DEFAULTS, defaultUrencriterium } from './js/defaults.js';

const LANGS = ['en', 'nl'];
const LOCALE = { en: 'en-GB', nl: 'nl-NL' };
const OG_LOCALE = { en: 'en_GB', nl: 'nl_NL' };
const GUIDE_DIR = { en: 'guides', nl: 'gidsen' };
const PROVISIONAL = { en: ' (provisional)', nl: ' (voorlopig)' };
const RESERVED_SLUGS = new Set(['guides', 'gidsen', 'js']);
const RESERVED_PAIR_IDS = new Set(['calculator', 'guides']); // pages that the build makes itself
// Order of the guides index. A guide that is missing here is listed too, just before business-bank.
const GUIDE_ORDER = [
  'zzp-meaning', 'net-income', 'net-income-tables', 'zzp-alongside-job', 'zelfstandigenaftrek', 'startersaftrek', 'mkb-winstvrijstelling', 'zvw', 'hourly-rate',
  'voorlopige-aanslag', 'btw-kor', 'aov-pension', 'zzp-after-aow', 'start-zzp-kvk', 'wet-dba', 'business-bank'
];
// Guides linked below the calculator.
const KEY_GUIDES = ['net-income', 'zelfstandigenaftrek', 'hourly-rate', 'voorlopige-aanslag', 'business-bank', 'net-income-tables'];
const UI = {
  en: {
    lastChecked: 'Last checked', related: 'Related guides', faq: 'Frequently asked questions',
    ctaTitle: 'Calculate your own numbers', ctaText: 'Enter your rate, hours and costs to see your net income for 2025, 2026 and 2027.',
    ctaLink: 'Open the ZZP tax calculator', contact: 'Contact', breadcrumb: 'Breadcrumb', nav: 'Main navigation',
    notFoundTitle: 'Page not found', notFoundText: 'This page does not exist (any more).',
    ogImageAlt: 'Dutch ZZP Tax Calculator for 2025, 2026 and 2027 on zzphelder.nl',
    guides: 'Guides', allGuides: 'All guides', guidesTitle: 'ZZP tax guides for freelancers in the Netherlands',
    guidesDescription: 'Guides for Dutch ZZP freelancers: net income, deductions, Zvw, VAT, hourly rate, provisional assessment, KVK registration, Wet DBA and bank accounts.',
    guidesIntro: "New to ZZP? Start with what a ZZP'er is, then choose the guide that matches your question.",
    name: 'Name', feeFrom: 'Monthly fee from', freePlan: 'Free plan', englishApp: 'English app', bestFor: 'Best for',
    noPaidLinks: 'There are no paid links on this site at the moment. When there are, they are labelled and listed here.',
    paidLinks: what => `This site has paid links to the providers below. We can earn a ${what} if you open an account through one of them.`,
    yes: 'Yes', no: 'No', visit: 'Visit', affiliateLabel: 'affiliate link', referralLabel: 'referral link',
    checked: 'Checked on', unverified: "Prices not confirmed — check the bank's website", commission: 'commission', commissionOrBonus: 'commission or referral bonus',
    disclosure: (what, names) => `We earn a ${what} from ${names} if you open an account via these links. It does not change our ranking criteria.`,
    criteria: 'How we order these accounts: monthly cost first (the monthly fee, one-time fees you cannot avoid, then payment fees for our reference use: about 10 transfers and more than €2,500 sent per month), then a free plan, an English app and features. What a provider pays us does not count.',
    tableNote: (date, partly) => `Prices checked on ${date}${partly ? ', except where a row says they are not confirmed' : ''}; confirm them on the provider's own site.`
  },
  nl: {
    lastChecked: 'Laatst gecontroleerd', related: 'Gerelateerde gidsen', faq: 'Veelgestelde vragen',
    ctaTitle: 'Reken je eigen cijfers uit', ctaText: 'Vul je uurtarief, uren en kosten in en zie je netto inkomen voor 2025, 2026 en 2027.',
    ctaLink: 'Open de zzp-belastingcalculator', contact: 'Contact', breadcrumb: 'Kruimelpad', nav: 'Hoofdnavigatie',
    notFoundTitle: 'Pagina niet gevonden', notFoundText: 'Deze pagina bestaat niet (meer).',
    ogImageAlt: 'ZZP Belastingcalculator voor 2025, 2026 en 2027 op zzphelder.nl',
    guides: 'Gidsen', allGuides: 'Alle gidsen', guidesTitle: "Gidsen over belasting voor zzp'ers",
    guidesDescription: "Gidsen voor zzp'ers: netto inkomen, aftrekposten, Zvw, btw, uurtarief, voorlopige aanslag, inschrijven bij KVK, Wet DBA en zakelijke rekeningen.",
    guidesIntro: 'Nieuw als zzp’er? Begin met wat een zzp’er is en kies daarna de gids die bij je vraag past.',
    name: 'Naam', feeFrom: 'Maandkosten vanaf', freePlan: 'Gratis pakket', englishApp: 'Engelstalige app', bestFor: 'Het beste voor',
    noPaidLinks: 'Op dit moment staan er geen betaalde links op deze site. Zodra die er zijn, worden ze gemarkeerd en hier vermeld.',
    paidLinks: what => `Deze site heeft betaalde links naar de onderstaande aanbieders. Open je via zo'n link een rekening, dan kunnen we ${what} ontvangen.`,
    yes: 'Ja', no: 'Nee', visit: 'Bekijk', affiliateLabel: 'affiliatelink', referralLabel: 'doorverwijslink',
    checked: 'Gecontroleerd op', unverified: 'Prijzen niet bevestigd — controleer de website van de bank', commission: 'commissie', commissionOrBonus: 'commissie of een doorverwijsbonus',
    disclosure: (what, names) => `Wij ontvangen ${what} van ${names} als je via deze links een rekening opent. Dit verandert niets aan onze criteria voor de volgorde.`,
    criteria: 'Zo bepalen we de volgorde: eerst de maandkosten (het maandbedrag, eenmalige kosten waar je niet onderuit komt en daarna de betaalkosten bij ons referentiegebruik: ongeveer 10 overschrijvingen en meer dan €2.500 verzonden per maand), dan een gratis pakket, een Engelstalige app en functies. Wat een aanbieder ons betaalt, telt niet mee.',
    tableNote: (date, partly) => `Prijzen gecontroleerd op ${date}${partly ? ', behalve waar een rij zegt dat ze niet bevestigd zijn' : ''}; controleer ze op de site van de aanbieder.`
  }
};

// calc parameter → [engine input, kind]. Names match the calculator's URL hash.
const CALC_PARAMS = {
  year: 'year', rate: 'number', hours: 'number', rev: 'number', exp: 'number', aov: 'number',
  pension: 'number', uc: 'flag', sa: 'flag', mode: 'mode', field: 'field'
};
const DISCLOSURE_TYPES = ['affiliate', 'referral', 'none'];
// Every comment that starts with "partner", so a mistyped marker cannot vanish silently.
// "|$" also catches a comment that is never closed.
const PARTNER_COMMENT = /<!--\s*partner[\s\S]*?(?:-->|$)/gi;
const TABLE_MARKER = /^<!--\s*partners:table\s*-->$/;
const CARDS_MARKER = /^<!--\s*partners:cards\s+ids="([^"]*)"\s*-->$/;
const DISCLOSURE_MARKER = /^<!--\s*partners:disclosure\s*-->$/;
// A start tag of a link, and one attribute inside it. Quoted values may contain ">".
const LINK_TAG = /<a(?=[\s/])(?:"[^"]*"|'[^']*'|[^"'>])*>/gi;
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
// Paths under the root that hold source files: never an output directory, nor inside one.
const SOURCE_PATHS = ['js', 'css', 'img', 'design', 'content', 'templates', 'tests', 'docs', '.git', '.github', 'partners.json', 'site.json'];
// Result fields that are percentages: multiplier to get a percent number.
const PERCENT_FIELDS = { effectiveTaxRate: 1, netMargin: 1, zvwRate: 100 };

// Result field → the TAX_CONFIG keys its value depends on; inputs and plain sums of inputs depend
// on none. A numeric field that is missing here is marked when the year has any provisional key.
const union = (...lists) => [...new Set(lists.flat())];
const DEDUCTION_KEYS = ['zelfstandigenaftrek', 'startersaftrek'];
const PROFIT_KEYS = union(DEDUCTION_KEYS, ['mkbRate']); // also taxable profit and Box 1 income
const ZVW_KEYS = union(PROFIT_KEYS, ['zvwRate', 'zvwCap']);
const BRACKET_KEYS = union(PROFIT_KEYS, ['b1Limit', 'b2Limit', 'r1', 'r2', 'r3']);
const ADJUSTMENT_KEYS = union(PROFIT_KEYS, ['b2Limit', 'tariefsaanpassingRate']);
const GROSS_TAX_KEYS = union(BRACKET_KEYS, ADJUSTMENT_KEYS);
const AHK_KEYS = union(PROFIT_KEYS, ['maxAlgemeneHeffingskorting', 'ahkThreshold', 'ahkRate']);
// Arbeidskorting uses the profit before any deduction, so only its own table counts.
const LABOUR_CREDIT_KEYS = ['calculateArbeidskorting'];
const TAX_KEYS = union(GROSS_TAX_KEYS, AHK_KEYS, LABOUR_CREDIT_KEYS);
const NET_KEYS = union(TAX_KEYS, ZVW_KEYS);
const FIELD_CONFIG_KEYS = {
  grossRevenue: [], operatingExpenses: [], totalExpenses: [], profitBeforeDeductions: [],
  pensionDeduction: [], aovDeduction: [], personalDeductions: [],
  zelfstandigenaftrek: ['zelfstandigenaftrek'],
  startersaftrek: DEDUCTION_KEYS, totalEntrepreneurDeductions: DEDUCTION_KEYS, profitAfterEntrepreneurDeductions: DEDUCTION_KEYS,
  mkbWinstvrijstelling: PROFIT_KEYS, taxableProfit: PROFIT_KEYS, taxableIncomeBox1: PROFIT_KEYS,
  zvwContribution: ZVW_KEYS, zvwRate: ['zvwRate'], zvwCap: ['zvwCap'],
  box1BracketTax: BRACKET_KEYS, tariefsaanpassing: ADJUSTMENT_KEYS, box1GrossTax: GROSS_TAX_KEYS,
  algemeneHeffingskorting: AHK_KEYS, arbeidskorting: LABOUR_CREDIT_KEYS, totalTaxCredits: TAX_KEYS, finalBox1Tax: TAX_KEYS,
  netAnnual: NET_KEYS, netMonthly: NET_KEYS, netWeekly: NET_KEYS, netDaily: NET_KEYS, netHourly: NET_KEYS,
  effectiveTaxRate: NET_KEYS, netMargin: NET_KEYS
};

/** True when a calc result depends on a provisional key. The startersaftrek only counts with sa=1. */
function isProvisionalResult(field, result) {
  const { provisionalKeys } = TAX_CONFIG[result.inputs.taxYear];
  const keys = FIELD_CONFIG_KEYS[field];
  if (!keys) return provisionalKeys.length > 0;
  return keys.some(key => (key !== 'startersaftrek' || result.inputs.hasStartersaftrek) && provisionalKeys.includes(key));
}

class BuildError extends Error {}

const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const escapeText = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const jsonLd = obj => `    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...obj })
  .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
  .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}</script>`;

function formatEuro(value, lang) {
  return new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
    .format(Math.round(value) || 0);
}
function formatPercent(percent, lang, min, max) {
  return new Intl.NumberFormat(LOCALE[lang], { minimumFractionDigits: min, maximumFractionDigits: max }).format(percent) + '%';
}
/** A monthly fee: whole euros without decimals, other amounts with cents. */
function formatFee(value, lang) {
  const digits = Number.isInteger(value) ? 0 : 2;
  return new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(value);
}
/** True for a YYYY-MM-DD string that is a day in the calendar. */
function isRealDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso);
}
function formatDate(iso, lang) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

function parseYear(value, fallback) {
  if (value === undefined) return fallback;
  const year = Number(value);
  if (!SUPPORTED_YEARS.includes(year)) throw new BuildError(`unsupported year ${value} (supported: ${SUPPORTED_YEARS.join(', ')})`);
  return year;
}

function calcPlaceholder(args, lang, now) {
  for (const key of Object.keys(args)) {
    if (!(key in CALC_PARAMS)) throw new BuildError(`unknown calc param "${key}"`);
  }
  if (!args.field) throw new BuildError('calc placeholder needs field=');
  const d = CALCULATOR_DEFAULTS;
  const year = parseYear(args.year, defaultTaxYear(now));
  const num = (key, fallback) => {
    if (args[key] === undefined) return fallback;
    const n = Number(args[key]);
    if (!Number.isFinite(n) || n < 0) throw new BuildError(`calc param ${key}=${args[key]} must be a number ≥ 0`);
    return n;
  };
  const flag = (key, fallback) => {
    if (args[key] === undefined) return fallback;
    if (args[key] !== '0' && args[key] !== '1') throw new BuildError(`calc param ${key}=${args[key]} must be 0 or 1`);
    return args[key] === '1';
  };
  const mode = args.mode ?? d.calculationMode;
  if (mode !== 'hourly' && mode !== 'annual') throw new BuildError(`calc param mode=${mode} must be hourly or annual`);
  // Hourly mode ignores rev, so the page would silently print the figure for rate × hours.
  if (args.rev !== undefined && mode !== 'annual') throw new BuildError('calc param rev= needs mode=annual');
  const hours = num('hours', d.billableHours);
  const result = calculateZZPTax({
    taxYear: year,
    calculationMode: mode,
    hourlyRate: num('rate', d.hourlyRate),
    billableHours: hours,
    annualRevenue: num('rev', d.annualRevenue),
    operatingExpenses: num('exp', d.expenses),
    aovInsurance: num('aov', d.aov),
    pensionContribution: num('pension', d.pension),
    // Like the calculator: the urencriterium box follows the hours unless the link sets uc.
    hasUrencriterium: flag('uc', defaultUrencriterium(hours)),
    hasStartersaftrek: flag('sa', d.startersaftrek)
  });
  const value = result[args.field];
  if (typeof value !== 'number') throw new BuildError(`unknown calc field "${args.field}"`);
  const text = args.field in PERCENT_FIELDS
    ? formatPercent(value * PERCENT_FIELDS[args.field], lang, 1, args.field === 'zvwRate' ? 3 : 1)
    : formatEuro(value, lang);
  return isProvisionalResult(args.field, result) ? text + PROVISIONAL[lang] : text;
}

function cfgPlaceholder(args, lang, now) {
  for (const key of Object.keys(args)) {
    if (key !== 'year' && key !== 'key') throw new BuildError(`unknown cfg param "${key}"`);
  }
  const config = TAX_CONFIG[parseYear(args.year, defaultTaxYear(now))];
  const key = args.key;
  if (!key || key === 'year' || typeof config[key] !== 'number') throw new BuildError(`unknown cfg key "${key}"`);
  const isRate = /^r\d$|Rate$/.test(key);
  const text = isRate ? formatPercent(config[key] * 100, lang, 2, 3) : formatEuro(config[key], lang);
  return config.provisionalKeys.includes(key) ? text + PROVISIONAL[lang] : text;
}

/** Replaces {{…}} placeholders. Throws BuildError on an unknown or malformed placeholder. */
function renderPlaceholders(text, { lang, basePath, now }) {
  const out = text.replace(/\{\{([^{}]*)\}\}/g, (all, inner) => {
    const [name, ...rest] = inner.trim().split(/\s+/);
    const args = {};
    for (const token of rest) {
      const m = /^([a-zA-Z]+)=([^\s=]+)$/.exec(token);
      if (!m) throw new BuildError(`malformed placeholder param "${token}" in ${all}`);
      args[m[1]] = m[2];
    }
    if (name === 'base' && rest.length === 0) return basePath;
    if (name === 'calc') return calcPlaceholder(args, lang, now);
    if (name === 'cfg') return cfgPlaceholder(args, lang, now);
    throw new BuildError(`unknown placeholder ${all}`);
  });
  if (out.includes('{{')) throw new BuildError(`unknown placeholder near "${out.slice(out.indexOf('{{'), out.indexOf('{{') + 40)}"`);
  return out;
}

/** Fills %%NAME%% layout tokens. Every token in the template must be given. */
function fill(template, tokens) {
  return template.replace(/%%([A-Z_]+)%%/g, (all, name) => {
    if (!(name in tokens)) throw new Error(`template token ${all} has no value`);
    return tokens[name];
  });
}

/** Returns the index of the tag that closes the element whose content starts at `from`. */
function findClose(html, tag, from) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = from;
  let depth = 1;
  let m;
  while ((m = re.exec(html))) {
    if (m[1]) {
      if (--depth === 0) return m.index;
    } else if (!m[0].endsWith('/>')) depth++;
  }
  throw new Error(`no closing </${tag}> after offset ${from}`);
}

function translation(lang, key) {
  const text = TRANSLATIONS[lang][key];
  if (typeof text !== 'string') throw new BuildError(`calculator: no ${lang} translation for data-i18n key "${key}"`);
  return text;
}

/** Sets title="…" and aria-label="…" on every tag that has data-i18n-title / data-i18n-aria-label. */
function prerenderI18nAttributes(html, lang) {
  return html.replace(/<[a-zA-Z][^<>]*\sdata-i18n-(?:title|aria-label)="[^<>]*>/g, tag => {
    let out = tag;
    for (const [, attr, key] of tag.matchAll(/\sdata-i18n-(title|aria-label)="([^"]+)"/g)) {
      const re = new RegExp(`(\\s${attr}=")[^"]*(")`);
      if (!re.test(out)) throw new BuildError(`calculator: data-i18n-${attr}="${key}" needs a ${attr} attribute`);
      out = out.replace(re, (all, start, end) => start + escapeHtml(translation(lang, key)) + end);
    }
    return out;
  });
}

/** Replaces the content of every data-i18n element with its translation (attributes kept). */
function prerenderI18n(source, lang) {
  const html = prerenderI18nAttributes(source, lang);
  const open = /<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>/g;
  let out = '';
  let pos = 0;
  let m;
  while ((m = open.exec(html))) {
    const [tag, name, key] = m;
    const text = translation(lang, key);
    const start = m.index + tag.length;
    const end = findClose(html, name, start);
    out += html.slice(pos, start) + escapeText(text);
    pos = end;
    open.lastIndex = end;
  }
  return out + html.slice(pos);
}

const isText = v => typeof v === 'string' && v.trim() !== '' && !v.includes('{{');
function isHttpsUrl(v) {
  if (!isText(v) || /\s/.test(v)) return false;
  try { return new URL(v).protocol === 'https:'; } catch { return false; }
}

function partnerProblems(p) {
  const problems = [];
  if (typeof p.id !== 'string' || !/^[a-z0-9-]+$/.test(p.id)) problems.push('id must match [a-z0-9-]+');
  if (!isText(p.name)) problems.push('name is required');
  if (p.url !== '' && !isHttpsUrl(p.url)) problems.push('url must be "" or an https URL');
  for (const key of ['fallbackUrl', 'sourceUrl']) {
    if (!isHttpsUrl(p[key])) problems.push(`${key} must be an https URL`);
  }
  for (const key of ['active', 'verified', 'freePlan', 'englishApp']) {
    if (typeof p[key] !== 'boolean') problems.push(`${key} must be true or false`);
  }
  if (!Number.isFinite(p.priority)) problems.push('priority must be a number');
  if (!Number.isFinite(p.monthlyFeeFrom) || p.monthlyFeeFrom < 0) problems.push('monthlyFeeFrom must be a number ≥ 0 (euros per month)');
  for (const lang of LANGS) {
    const features = p.features?.[lang];
    if (!(Array.isArray(features) && features.length && features.every(isText))) problems.push(`features.${lang} must be a non-empty array of texts`);
    if (!isText(p.bestFor?.[lang])) problems.push(`bestFor.${lang} is required`);
    if (p.rankingNote !== undefined && !isText(p.rankingNote?.[lang])) problems.push(`rankingNote.${lang} is required when rankingNote is set`);
  }
  if (!DISCLOSURE_TYPES.includes(p.disclosureType)) problems.push(`disclosureType must be one of ${DISCLOSURE_TYPES.join(', ')}`);
  if (!isRealDate(p.checkedAt)) problems.push('checkedAt must be a real date (YYYY-MM-DD)');
  return problems;
}

/** Reads and validates partners.json. Returns the partners sorted by priority, or null on errors. */
function readPartners(file, label, errors) {
  if (!fs.existsSync(file)) { errors.push(`${label}: file not found`); return null; }
  let list;
  try { list = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) { errors.push(`${label}: bad JSON: ${err.message}`); return null; }
  if (!Array.isArray(list)) { errors.push(`${label}: must be a JSON array of partners`); return null; }
  const problems = [];
  const ids = new Set();
  const priorities = new Set();
  list.forEach((p, index) => {
    if (!p || typeof p !== 'object') { problems.push(`entry ${index + 1} must be an object`); return; }
    const name = `partner "${p.id ?? index + 1}"`;
    problems.push(...partnerProblems(p).map(problem => `${name}: ${problem}`));
    if (ids.has(p.id)) problems.push(`duplicate id "${p.id}"`);
    // Equal priorities would let the file order decide the ranking.
    if (priorities.has(p.priority)) problems.push(`${name}: duplicate priority ${p.priority}`);
    ids.add(p.id);
    priorities.add(p.priority);
  });
  if (problems.length) { errors.push(...problems.map(problem => `${label}: ${problem}`)); return null; }
  return [...list].sort((a, b) => a.priority - b.priority);
}

/** The one place that decides whether a partner link is paid. */
const isPaid = p => p.url !== '' && p.disclosureType !== 'none';

/** A sponsored link for a paid partner; the plain escaped text for an unpaid one (no link). */
function partnerLink(p, text, lang) {
  if (!isPaid(p)) return escapeText(text);
  const label = ` <span class="partner-label text-xs text-slate-500">(${p.disclosureType === 'referral' ? UI[lang].referralLabel : UI[lang].affiliateLabel})</span>`;
  return `<a data-partner="${p.id}" href="${escapeHtml(p.url)}" rel="sponsored noopener" target="_blank">${escapeText(text)}</a>${label}`;
}

const unverifiedNote = lang => `<span class="partner-unverified">${escapeText(UI[lang].unverified)}</span>`;

function partnerCards(partners, lang) {
  const ui = UI[lang];
  const yesNo = value => value ? ui.yes : ui.no;
  return [
    '<div class="partner-cards grid gap-4 sm:grid-cols-2 my-4" data-partner-block="cards">',
    ...partners.map(p => [
      `    <div class="partner-card border border-slate-200 rounded-xl p-4 bg-white" data-partner-card="${p.id}">`,
      `        <h3 style="margin-top:0">${escapeText(p.name)}</h3>`,
      `        <p>${ui.feeFrom}: <strong>${formatFee(p.monthlyFeeFrom, lang)}</strong><br>${ui.freePlan}: ${yesNo(p.freePlan)}<br>${ui.englishApp}: ${yesNo(p.englishApp)}</p>`,
      '        <ul>',
      ...p.features[lang].map(f => `            <li>${escapeText(f)}</li>`),
      '        </ul>',
      `        <p><strong>${ui.bestFor}:</strong> ${escapeText(p.bestFor[lang])}</p>`,
      ...(isPaid(p) ? [`        <p>${partnerLink(p, `${ui.visit} ${p.name}`, lang)}</p>`] : []),
      `        <p class="text-xs text-slate-500" style="margin-bottom:0">${p.verified ? `${ui.checked} <time datetime="${p.checkedAt}">${formatDate(p.checkedAt, lang)}</time>` : unverifiedNote(lang)}</p>`,
      '    </div>'
    ].join('\n')),
    '</div>'
  ].join('\n');
}

function partnerTable(partners, lang) {
  const ui = UI[lang];
  const yesNo = value => value ? ui.yes : ui.no;
  const dates = partners.filter(p => p.verified).map(p => p.checkedAt).sort();
  const note = dates.length ? ui.tableNote(formatDate(dates[0], lang), dates.length < partners.length) : '';
  const unverified = p => p.verified ? '' : `<br><span class="text-xs text-slate-500">${unverifiedNote(lang)}</span>`;
  return [
    '<div class="partner-table my-4" data-partner-block="table" style="overflow-x:auto">',
    '    <table>',
    `        <thead><tr>${[ui.name, ui.feeFrom, ui.freePlan, ui.englishApp, ui.bestFor].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>`,
    '        <tbody>',
    ...partners.map(p => `            <tr data-partner-row="${p.id}"><th scope="row">${partnerLink(p, p.name, lang)}</th><td>${formatFee(p.monthlyFeeFrom, lang)}${unverified(p)}</td><td>${yesNo(p.freePlan)}</td><td>${yesNo(p.englishApp)}</td><td>${escapeText(p.bestFor[lang])}</td></tr>`),
    '        </tbody>',
    '    </table>',
    ...(note ? [`    <p class="text-xs text-slate-500">${escapeText(note)}</p>`] : []),
    '</div>'
  ].join('\n');
}

function disclosureLine(partners, lang) {
  const ui = UI[lang];
  const names = new Intl.ListFormat(LOCALE[lang], { type: 'conjunction' }).format(partners.map(p => p.name));
  const what = partners.some(p => p.disclosureType === 'referral') ? ui.commissionOrBonus : ui.commission;
  return `<p class="partner-disclosure text-sm text-slate-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">${escapeText(ui.disclosure(what, names))}</p>`;
}

/** For the disclosure page: who pays for links today, as partners.json says. No links of its own. */
function paidLinksBlock(partners, lang) {
  const ui = UI[lang];
  const paid = partners.filter(isPaid);
  const what = paid.some(p => p.disclosureType === 'referral') ? ui.commissionOrBonus : ui.commission;
  return [
    '<div class="paid-links" data-paid-links>',
    `    <p>${escapeText(paid.length ? ui.paidLinks(what) : ui.noPaidLinks)}</p>`,
    ...(paid.length ? ['    <ul>', ...paid.map(p => `        <li>${escapeText(p.name)}</li>`), '    </ul>'] : []),
    '</div>'
  ].join('\n');
}

/** The ranking criteria, with the rankingNote of each partner shown on the page. */
function criteriaNote(partners, lang) {
  const text = [UI[lang].criteria, ...partners.filter(p => p.rankingNote).map(p => p.rankingNote[lang])].join(' ');
  return `<p class="partner-criteria text-xs text-slate-600">${escapeText(text)}</p>`;
}

/**
 * Replaces the partner markers of one page body. \`partners\` is sorted by priority.
 * The disclosure line (paid partners of all blocks) and the criteria note come once per page,
 * before the first block that shows a partner.
 */
function renderPartners(body, lang, partners) {
  const known = new Set(partners.map(p => p.id));
  const active = partners.filter(p => p.active);
  const blocks = [...body.matchAll(PARTNER_COMMENT)].map(([marker]) => {
    if (TABLE_MARKER.test(marker)) return { type: 'table', list: active };
    // Shows no partner block, so it brings neither the disclosure line nor the criteria note.
    if (DISCLOSURE_MARKER.test(marker)) return { type: 'disclosure', list: [] };
    const cards = CARDS_MARKER.exec(marker);
    const ids = cards ? cards[1].split(',').map(id => id.trim()).filter(Boolean) : [];
    if (!ids.length) throw new BuildError(`bad partner marker ${marker} (use <!-- partners:cards ids="a,b" -->, <!-- partners:table --> or <!-- partners:disclosure -->)`);
    for (const id of ids) {
      if (!known.has(id)) throw new BuildError(`unknown partner id "${id}" in ${marker.trim()}`);
    }
    return { type: 'cards', list: active.filter(p => ids.includes(p.id)) };
  });
  const used = new Set(blocks.flatMap(b => b.list));
  const shown = active.filter(p => used.has(p));
  const paid = shown.filter(isPaid);
  let intro = shown.length
    ? [...(paid.length ? [disclosureLine(paid, lang)] : []), criteriaNote(shown, lang)].join('\n') + '\n'
    : '';
  let index = 0;
  return body.replace(PARTNER_COMMENT, () => {
    const { type, list } = blocks[index++];
    if (type === 'disclosure') return paidLinksBlock(active, lang);
    if (!list.length) return '';
    const html = intro + (type === 'table' ? partnerTable(list, lang) : partnerCards(list, lang));
    intro = '';
    return html;
  });
}

const hostOf = url => url.hostname.replace(/\.$/, '').replace(/^www\./, '');

/** The partner (also an inactive one) whose site \`href\` points to, or undefined. */
function partnerOfHref(href, partners) {
  let target;
  try { target = new URL(href, 'https://relative.invalid'); } catch { return undefined; }
  if (target.protocol !== 'https:' && target.protocol !== 'http:') return undefined;
  const host = hostOf(target);
  return partners.find(p => [p.fallbackUrl, p.url].filter(Boolean)
    .map(url => hostOf(new URL(url)))
    .some(own => host === own || host.endsWith(`.${own}`)));
}

/** The attributes of a link start tag: { name (lower case), value, source }. */
function linkAttributes(tag) {
  return [...tag.slice(2, -1).matchAll(ATTRIBUTE)].map(([source, name, double, single, bare]) => (
    { name: name.toLowerCase(), value: (double ?? single ?? bare ?? '').trim(), source }
  ));
}

/**
 * Fails on a typed link to a partner's site: it would not follow partners.json. A citation
 * (<a data-cite …>) is allowed and gets rel="noopener" in place of any typed rel. Returns the body.
 */
function checkPartnerLinks(body, partners) {
  const out = [];
  const unchecked = []; // everything except the accepted citations
  let pos = 0;
  for (const m of body.matchAll(LINK_TAG)) {
    const attributes = linkAttributes(m[0]);
    if (!attributes.some(a => a.name === 'data-cite')) continue;
    const href = attributes.find(a => a.name === 'href')?.value;
    const partner = href === undefined ? undefined : partnerOfHref(href, partners);
    if (!partner) continue;
    // Compared with every partner: affiliate networks share one tracking host.
    const target = new URL(href.replace(/&amp;/g, '&'), 'https://relative.invalid').href;
    const paid = partners.find(p => p.url && new URL(p.url).href === target);
    if (paid) throw new BuildError(`data-cite link to the affiliate url of partner "${paid.id}" (${href}): use a partners marker`);
    const kept = attributes.filter(a => a.name !== 'rel').map(a => a.source);
    const before = body.slice(pos, m.index);
    out.push(before, `<a ${kept.join(' ')} rel="noopener">`);
    unchecked.push(before);
    pos = m.index + m[0].length;
  }
  const rest = body.slice(pos);
  for (const [, double, single, bare] of [...unchecked, rest].join(' ').matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    const href = (double ?? single ?? bare).trim();
    const partner = partnerOfHref(href, partners);
    if (partner) throw new BuildError(`link to partner "${partner.id}" (${href}): use a partners marker, or <a data-cite …> for a citation`);
  }
  return out.join('') + rest;
}

/** Device and inode of an existing path: equal for symlinks and for other spellings of one directory. */
function fileIdentity(p) {
  try { const s = fs.statSync(p); return `${s.dev}:${s.ino}`; } catch { return null; }
}

/** True when \`child\` is \`parent\` or lies inside it. */
function isInside(child, parent) {
  const id = fileIdentity(parent);
  const starts = [child];
  if (fs.existsSync(child)) starts.push(fs.realpathSync(child));
  return starts.some(start => {
    for (let p = start; ; p = path.dirname(p)) {
      if (p === parent || (id && fileIdentity(p) === id)) return true;
      if (p === path.dirname(p)) return false;
    }
  });
}

/** The output directory is removed on every build, so it must not be or hold any source. */
function assertSafeOutDir(out, root, content, partnersPath) {
  const sources = [...SOURCE_PATHS.map(name => path.join(root, name)), content, partnersPath];
  const unsafe = (fs.existsSync(out) && !fs.statSync(out).isDirectory())
    || [root, content, partnersPath].some(source => isInside(source, out))
    || sources.some(source => isInside(out, source));
  if (unsafe) throw new Error(`refusing to use ${out} as output directory (it would delete source files)`);
}

const META_RE = /^\uFEFF?\s*<!--meta\s([\s\S]*?)-->/;

function parseFragment(rel, lang, src, errors) {
  const m = META_RE.exec(src);
  if (!m) { errors.push(`${rel}: must start with <!--meta {JSON} -->`); return null; }
  let meta;
  try { meta = JSON.parse(m[1]); } catch (err) { errors.push(`${rel}: bad meta JSON: ${err.message}`); return null; }
  const problems = [];
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) problems.push('meta must be a JSON object');
  else {
    for (const key of ['pairId', 'slug', 'type', 'title', 'description', 'h1']) {
      if (typeof meta[key] !== 'string' || !meta[key].trim()) problems.push(`meta.${key} is required`);
    }
    if (meta.type !== undefined && meta.type !== 'guide' && meta.type !== 'page') problems.push('meta.type must be "guide" or "page"');
    if (typeof meta.pairId === 'string' && !/^[a-z0-9-]+$/.test(meta.pairId)) problems.push('meta.pairId must match [a-z0-9-]+');
    if (RESERVED_PAIR_IDS.has(meta.pairId)) problems.push(`meta.pairId "${meta.pairId}" is reserved`);
    if (typeof meta.slug === 'string' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) problems.push('meta.slug must match [a-z0-9-]+');
    if (meta.type === 'page' && RESERVED_SLUGS.has(meta.slug)) problems.push(`meta.slug "${meta.slug}" is reserved`);
    if (meta.type === 'guide' && meta.lastChecked === undefined) problems.push('meta.lastChecked is required for guides');
    if (meta.lastChecked !== undefined && !isRealDate(meta.lastChecked)) problems.push('meta.lastChecked must be a real date (YYYY-MM-DD)');
    if (meta.related !== undefined && !(Array.isArray(meta.related) && meta.related.every(r => typeof r === 'string'))) problems.push('meta.related must be an array of pairIds');
    if (meta.faq !== undefined && !(Array.isArray(meta.faq) && meta.faq.every(f => f && typeof f.q === 'string' && typeof f.a === 'string'))) problems.push('meta.faq must be an array of { "q", "a" } strings');
  }
  const body = src.slice(m[0].length);
  const rootRelative = /\b(?:href|src|srcset|action|poster)\s*=\s*["']?\/(?!\/)/i.exec(body);
  if (rootRelative) problems.push(`root-relative link without {{base}}: ${rootRelative[0]}…`);
  if (/<h1[\s>]/i.test(body)) problems.push('the fragment must not contain <h1> (the layout renders meta.h1)');
  if (problems.length) { errors.push(...problems.map(p => `${rel}: ${p}`)); return null; }
  return { kind: meta.type, lang, pairId: meta.pairId, meta, body, source: rel };
}

function readFragments(dir, errors) {
  const fragments = [];
  for (const lang of LANGS) {
    const langDir = path.join(dir, lang);
    if (!fs.existsSync(langDir)) continue;
    for (const name of fs.readdirSync(langDir).sort()) {
      if (!name.endsWith('.html')) continue;
      const rel = `${lang}/${name}`;
      const fragment = parseFragment(rel, lang, fs.readFileSync(path.join(langDir, name), 'utf8'), errors);
      if (fragment) fragments.push(fragment);
    }
  }
  return fragments;
}

export async function build({ root = process.cwd(), contentDir = 'content', outDir = 'dist', partnersFile = 'partners.json', now = new Date() } = {}) {
  root = path.resolve(root);
  const out = path.resolve(root, outDir);
  const content = path.resolve(root, contentDir);
  const partnersPath = path.resolve(root, partnersFile);
  assertSafeOutDir(out, root, content, partnersPath);

  const site = JSON.parse(fs.readFileSync(path.join(root, 'site.json'), 'utf8'));
  const baseUrl = String(site.baseUrl || '').replace(/\/+$/, '');
  let parsedBase;
  try { parsedBase = new URL(baseUrl); } catch { throw new Error(`site.json baseUrl "${site.baseUrl}" is not a URL`); }
  const basePath = parsedBase.pathname.replace(/\/+$/, '');
  const contactEmail = String(site.contactEmail || '').trim();
  const navLabels = site.nav?.labels || {};
  const tpl = name => fs.readFileSync(path.join(root, 'templates', name), 'utf8');
  const layout = tpl('layout.html');
  const calculatorTpl = tpl('calculator.html');
  const redirectTpl = tpl('redirect.html');

  const errors = [];
  const warnings = [];
  if (!contactEmail) warnings.push('site.json contactEmail is empty: contact lines and blocks are left out');

  const partners = readPartners(partnersPath, partnersFile, errors);

  // ---- pages -------------------------------------------------------------------------------
  const pages = [];
  for (const lang of LANGS) {
    const text = site.calculator?.[lang] || {};
    pages.push({
      kind: 'calculator', lang, pairId: 'calculator', path: `/${lang}/`, source: 'templates/calculator.html',
      meta: { title: text.title, description: text.description, h1: TRANSLATIONS[lang].appTitle }
    });
    pages.push({
      kind: 'index', lang, pairId: 'guides', path: `/${lang}/${GUIDE_DIR[lang]}/`, source: `guides index (${lang})`,
      meta: { title: UI[lang].guidesTitle, description: UI[lang].guidesDescription, h1: UI[lang].guidesTitle }
    });
  }
  for (const f of readFragments(content, errors)) {
    f.path = f.kind === 'guide' ? `/${f.lang}/${GUIDE_DIR[f.lang]}/${f.meta.slug}/` : `/${f.lang}/${f.meta.slug}/`;
    pages.push(f);
  }

  const pairs = new Map();
  const paths = new Map();
  for (const page of pages) {
    const pair = pairs.get(page.pairId) || {};
    if (pair[page.lang]) errors.push(`${page.source}: duplicate pairId "${page.pairId}" for ${page.lang} (also ${pair[page.lang].source})`);
    pair[page.lang] = page;
    pairs.set(page.pairId, pair);
    if (paths.has(page.path)) errors.push(`${page.source}: URL ${page.path} is also used by ${paths.get(page.path)}`);
    paths.set(page.path, page.source);
  }
  for (const [pairId, pair] of pairs) {
    for (const lang of LANGS) {
      if (!pair[lang]) errors.push(`pairId "${pairId}" has no ${lang} page (pair partner missing for ${Object.values(pair)[0].source})`);
    }
  }
  for (const page of pages) {
    for (const id of page.meta.related || []) {
      if (!pairs.has(id)) errors.push(`${page.source}: related pairId "${id}" does not exist`);
    }
  }

  // Placeholders in fragment text and meta; SEO limits.
  const titles = new Map();
  for (const page of pages) {
    const ctx = { lang: page.lang, basePath, now };
    try {
      const meta = { ...page.meta };
      for (const key of ['title', 'description', 'h1']) meta[key] = renderPlaceholders(String(meta[key] ?? ''), ctx);
      if (meta.faq) meta.faq = meta.faq.map(({ q, a }) => ({ q: renderPlaceholders(q, ctx), a: renderPlaceholders(a, ctx) }));
      if (page.body !== undefined) {
        page.body = renderPlaceholders(page.body, ctx);
        if (partners) {
          page.body = checkPartnerLinks(page.body, partners); // before the markers add their own links
          page.body = renderPartners(page.body, page.lang, partners);
        }
      }
      page.meta = meta;
    } catch (err) {
      if (!(err instanceof BuildError)) throw err;
      errors.push(`${page.source}: ${err.message}`);
      continue;
    }
    const { title, description } = page.meta;
    if (!title || title.length > 60) errors.push(`${page.source}: title must be 1–60 characters (has ${title.length})`);
    if (!description || description.length > 160) errors.push(`${page.source}: description must be 1–160 characters (has ${description.length})`);
    if (titles.has(title)) errors.push(`${page.source}: title "${title}" is also used by ${titles.get(title)}`);
    titles.set(title, page.source);
  }
  if (errors.length) throw new BuildError(`Build failed:\n- ${errors.join('\n- ')}`);

  // ---- rendering helpers ---------------------------------------------------------------------
  const absolute = p => baseUrl + p;
  const local = p => basePath + p;
  const pageFor = (pairId, lang) => pairs.get(pairId)?.[lang];
  const missingNav = new Set();
  const navLinks = (ids, lang, current, cls) => (ids || []).map(id => {
    const target = pageFor(id, lang);
    if (!target) {
      if (!missingNav.has(id)) warnings.push(`site.json nav: no page with pairId "${id}" yet (link left out)`);
      missingNav.add(id);
      return null;
    }
    const label = navLabels[lang]?.[id] || target.meta.h1;
    const currentAttr = target === current ? ' aria-current="page"' : '';
    return `                <a href="${escapeHtml(local(target.path))}"${currentAttr} class="${cls}">${escapeText(label)}</a>`;
  }).filter(Boolean).join('\n');
  const guideRank = page => {
    const rank = GUIDE_ORDER.indexOf(page.pairId);
    return rank >= 0 ? rank : GUIDE_ORDER.indexOf('business-bank') - 0.5;
  };
  const guidesOf = lang => pages.filter(p => p.kind === 'guide' && p.lang === lang).sort((a, b) => guideRank(a) - guideRank(b));
  const calculatorLabel = lang => navLabels[lang]?.calculator || site.siteName?.[lang];
  const breadcrumb = (lang, current) => `<nav aria-label="${UI[lang].breadcrumb}" class="text-xs text-slate-500 mb-3"><a href="${escapeHtml(local(pageFor('calculator', lang).path))}" class="hover:text-blue-700 underline">${escapeText(calculatorLabel(lang))}</a> › <span>${escapeText(current)}</span></nav>`;
  const breadcrumbLd = (page, current) => jsonLd({
    '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: calculatorLabel(page.lang), item: absolute(pageFor('calculator', page.lang).path) },
      { '@type': 'ListItem', position: 2, name: current, item: absolute(page.path) }
    ]
  });
  const contactLine = lang => contactEmail
    ? `<span>${UI[lang].contact}: <a href="mailto:${escapeHtml(contactEmail)}" class="text-blue-600 hover:text-blue-800 underline">${escapeText(contactEmail)}</a></span>`
    : '';

  /** The social share image (img/og.png, 1200×630). Also on the noindex pages: links to them get shared too. */
  function shareImageTags(lang) {
    const image = escapeHtml(absolute('/img/og.png'));
    return [
      `    <meta property="og:image" content="${image}">`,
      '    <meta property="og:image:width" content="1200">',
      '    <meta property="og:image:height" content="630">',
      `    <meta property="og:image:alt" content="${escapeHtml(UI[lang].ogImageAlt)}">`,
      '    <meta name="twitter:card" content="summary_large_image">',
      `    <meta name="twitter:image" content="${image}">`
    ];
  }

  const brandName = lang => site.brandName || site.siteName?.[lang] || '';

  function seoHead(page) {
    const url = absolute(page.path);
    const alt = lang => absolute(pageFor(page.pairId, lang).path);
    const { title, description } = page.meta;
    const lines = [
      `    <link rel="canonical" href="${escapeHtml(url)}">`,
      ...LANGS.map(lang => `    <link rel="alternate" hreflang="${lang}" href="${escapeHtml(alt(lang))}">`),
      `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(alt('en'))}">`,
      `    <meta property="og:type" content="${page.kind === 'guide' ? 'article' : 'website'}">`,
      `    <meta property="og:site_name" content="${escapeHtml(brandName(page.lang))}">`,
      `    <meta property="og:title" content="${escapeHtml(title)}">`,
      `    <meta property="og:description" content="${escapeHtml(description)}">`,
      `    <meta property="og:url" content="${escapeHtml(url)}">`,
      `    <meta property="og:locale" content="${OG_LOCALE[page.lang]}">`,
      ...LANGS.filter(l => l !== page.lang).map(l => `    <meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`),
      ...shareImageTags(page.lang),
      `    <meta name="twitter:title" content="${escapeHtml(title)}">`,
      `    <meta name="twitter:description" content="${escapeHtml(description)}">`
    ];
    const homeUrl = absolute('/');
    if (page.kind === 'calculator') {
      lines.push(jsonLd({
        '@type': 'WebSite', name: brandName(page.lang), alternateName: ['zzphelder.nl', site.siteName?.[page.lang]], url: homeUrl, inLanguage: page.lang
      }));
      lines.push(jsonLd({
        '@type': 'WebApplication', name: site.siteName?.[page.lang], url, description, inLanguage: page.lang,
        applicationCategory: 'FinanceApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript',
        isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }
      }));
    } else if (page.kind === 'guide') {
      lines.push(jsonLd({
        '@type': 'Article', headline: page.meta.h1, description, inLanguage: page.lang, url, mainEntityOfPage: url,
        dateModified: page.meta.lastChecked, isPartOf: { '@type': 'WebSite', name: brandName(page.lang), url: homeUrl }
      }));
      lines.push(breadcrumbLd(page, page.meta.h1));
    } else if (page.kind === 'index') {
      lines.push(jsonLd({
        '@type': 'CollectionPage', name: page.meta.h1, description, inLanguage: page.lang, url,
        mainEntity: {
          '@type': 'ItemList', itemListElement: guidesOf(page.lang).map((guide, i) => (
            { '@type': 'ListItem', position: i + 1, name: guide.meta.h1, url: absolute(guide.path) }
          ))
        }
      }));
      lines.push(breadcrumbLd(page, UI[page.lang].guides));
    } else {
      lines.push(jsonLd({ '@type': 'WebPage', name: page.meta.h1, description, inLanguage: page.lang, url }));
    }
    if (page.meta.faq?.length) {
      lines.push(jsonLd({
        '@type': 'FAQPage', inLanguage: page.lang, mainEntity: page.meta.faq.map(({ q, a }) => ({
          '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a }
        }))
      }));
    }
    return lines.join('\n');
  }

  function fragmentMain(page) {
    const ui = UI[page.lang];
    const calc = pageFor('calculator', page.lang);
    const parts = [];
    parts.push('        <main class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">');
    parts.push('            <article class="lg:col-span-8 bg-white p-5 sm:p-8 rounded-2xl shadow-xs border border-slate-200/90">');
    if (page.kind === 'guide') {
      parts.push(`                ${breadcrumb(page.lang, page.meta.h1)}`);
    }
    parts.push(`                <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 leading-tight mb-2">${escapeText(page.meta.h1)}</h1>`);
    if (page.meta.lastChecked) {
      parts.push(`                <p class="text-xs text-slate-500 mb-6">${ui.lastChecked}: <time datetime="${page.meta.lastChecked}">${formatDate(page.meta.lastChecked, page.lang)}</time></p>`);
    }
    parts.push('                <div class="prose">', page.body.trim(), '                </div>');
    if (page.meta.faq?.length) {
      parts.push('                <section class="prose mt-8">', `                    <h2>${ui.faq}</h2>`);
      for (const { q, a } of page.meta.faq) parts.push(`                    <h3>${escapeText(q)}</h3>`, `                    <p>${escapeText(a)}</p>`);
      parts.push('                </section>');
    }
    if (page.kind === 'page' && contactEmail) {
      parts.push(`                <p class="mt-8 text-sm text-slate-700">${contactLine(page.lang)}</p>`);
    }
    parts.push('            </article>');
    if (page.kind === 'guide') {
      parts.push('            <aside class="lg:col-span-4 space-y-4">');
      parts.push('                <div class="bg-slate-900 text-white p-5 rounded-2xl">',
        `                    <p class="text-base font-bold mb-1">${ui.ctaTitle}</p>`,
        `                    <p class="text-sm text-slate-300 mb-3">${ui.ctaText}</p>`,
        `                    <a href="${escapeHtml(local(calc.path))}" class="inline-block bg-white text-slate-900 font-semibold text-sm px-3 py-1.5 rounded-lg hover:bg-blue-50">${ui.ctaLink} →</a>`,
        '                </div>');
      const related = (page.meta.related || []).filter(id => id !== page.pairId).slice(0, 3).map(id => pageFor(id, page.lang));
      if (related.length) {
        parts.push('                <div class="bg-white p-5 rounded-2xl border border-slate-200/90">',
          `                    <h2 class="text-base font-bold text-slate-900 mb-2">${ui.related}</h2>`,
          '                    <ul class="space-y-1.5 text-sm">',
          ...related.map(r => `                        <li><a href="${escapeHtml(local(r.path))}" class="text-blue-600 hover:text-blue-800 underline">${escapeText(r.meta.h1)}</a></li>`),
          '                    </ul>',
          '                </div>');
      }
      parts.push('            </aside>');
    }
    parts.push('        </main>');
    return parts.join('\n');
  }

  function guidesIndexMain(page) {
    const guides = guidesOf(page.lang);
    const list = guides.length ? [
      '            <ul class="space-y-4">',
      ...guides.map(guide => [
        '                <li class="border-t border-slate-200 pt-4">',
        `                    <a href="${escapeHtml(local(guide.path))}" class="text-lg font-bold text-blue-700 hover:text-blue-900 underline">${escapeText(guide.meta.h1)}</a>`,
        `                    <p class="text-sm text-slate-700 mt-1">${escapeHtml(guide.meta.description)}</p>`,
        '                </li>'
      ].join('\n')),
      '            </ul>'
    ] : [];
    return [
      '        <main class="bg-white p-5 sm:p-8 rounded-2xl shadow-xs border border-slate-200/90">',
      `            ${breadcrumb(page.lang, UI[page.lang].guides)}`,
      `            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 leading-tight mb-3">${escapeText(page.meta.h1)}</h1>`,
      `            <p class="text-base text-slate-700 mb-6 max-w-3xl" data-guides-intro>${escapeText(UI[page.lang].guidesIntro)}</p>`,
      ...list,
      '        </main>'
    ].join('\n');
  }

  /** The calculator page: the template, with links to the key guides and the index below it. */
  function calculatorMain(page) {
    const html = prerenderI18n(calculatorTpl, page.lang);
    if (!guidesOf(page.lang).length) return html;
    const ui = UI[page.lang];
    const key = KEY_GUIDES.map(id => pageFor(id, page.lang)).filter(p => p?.kind === 'guide');
    const block = [
      '    <section class="mt-4 bg-white p-4 sm:p-5 rounded-2xl shadow-xs border border-slate-200/90" aria-labelledby="guidesBlockTitle" data-guides-block>',
      `        <h2 id="guidesBlockTitle" class="text-base font-bold text-slate-900 mb-2">${escapeText(ui.guides)}</h2>`,
      ...(key.length ? [
        '        <ul class="grid gap-1.5 sm:grid-cols-2 text-sm mb-3">',
        ...key.map(g => `            <li><a href="${escapeHtml(local(g.path))}" class="text-blue-600 hover:text-blue-800 underline">${escapeText(g.meta.h1)}</a></li>`),
        '        </ul>'
      ] : []),
      `        <p class="text-sm font-semibold"><a href="${escapeHtml(local(pageFor('guides', page.lang).path))}" class="text-blue-600 hover:text-blue-800 underline">${escapeText(ui.allGuides)} →</a></p>`,
      '    </section>'
    ].join('\n');
    const end = html.lastIndexOf('</main>');
    if (end < 0) throw new Error('templates/calculator.html has no </main>');
    const after = end + '</main>'.length;
    return `${html.slice(0, after)}\n\n${block}${html.slice(after)}`;
  }

  function renderLayout(lang, { title, description, head, content, current, langHrefs, scripts = '' }) {
    const html = fill(layout, {
      LANG: lang,
      TITLE: escapeText(title),
      DESCRIPTION: escapeHtml(description),
      HEAD: head,
      NAV_LABEL: UI[lang].nav,
      HOME_URL: escapeHtml(local(`/${lang}/`)),
      SITE_NAME: escapeText(site.siteName?.[lang] || ''),
      NAV: navLinks(site.nav?.header, lang, current, 'text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline'),
      HREF_EN: escapeHtml(langHrefs.en),
      HREF_NL: escapeHtml(langHrefs.nl),
      CLASS_EN: lang === 'en' ? 'active' : 'text-slate-600',
      CLASS_NL: lang === 'nl' ? 'active' : 'text-slate-600',
      CONTENT: content,
      FOOTER_DISCLAIMER: escapeText(TRANSLATIONS[lang].footerDisclaimer),
      FOOTER_LINKS: navLinks(site.nav?.footer, lang, current, 'text-blue-600 hover:text-blue-800 underline'),
      CONTACT: contactLine(lang),
      SCRIPTS: scripts
    });
    return renderPlaceholders(html, { lang, basePath, now });
  }

  // ---- render --------------------------------------------------------------------------------
  const files = new Map(); // relative file → contents
  const result = [];
  for (const page of pages) {
    const langHrefs = Object.fromEntries(LANGS.map(l => [l, local(pageFor(page.pairId, l).path)]));
    const content = page.kind === 'calculator' ? calculatorMain(page)
      : page.kind === 'index' ? guidesIndexMain(page)
        : fragmentMain(page);
    const html = renderLayout(page.lang, {
      title: page.meta.title, description: page.meta.description, head: seoHead(page), content, current: page, langHrefs
    });
    const file = `${page.path.slice(1)}index.html`;
    files.set(file, html);
    result.push({ lang: page.lang, url: absolute(page.path), file, indexable: true });
  }

  // 404 (GitHub Pages serves /404.html for unknown paths) and the root redirect: both noindex.
  const notFound = LANGS.map(lang => [
    `            <section lang="${lang}" class="mb-6">`,
    `                <h${lang === 'en' ? 1 : 2} class="text-2xl font-extrabold text-slate-950 mb-2">${UI[lang].notFoundTitle}</h${lang === 'en' ? 1 : 2}>`,
    `                <p class="mb-2">${UI[lang].notFoundText}</p>`,
    `                <p><a href="${escapeHtml(local(`/${lang}/`))}" class="text-blue-600 underline">${UI[lang].ctaLink} →</a></p>`,
    '            </section>'
  ].join('\n')).join('\n');
  files.set('404.html', renderLayout('en', {
    title: `${UI.en.notFoundTitle} · ${UI.nl.notFoundTitle}`, description: UI.en.notFoundText,
    head: ['    <meta name="robots" content="noindex">', ...shareImageTags('en')].join('\n'),
    content: `        <main class="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90">\n${notFound}\n        </main>`,
    current: null, langHrefs: { en: local('/en/'), nl: local('/nl/') }
  }));
  result.push({ lang: null, url: absolute('/404.html'), file: '404.html', indexable: false });

  files.set('index.html', renderPlaceholders(fill(redirectTpl, {
    TITLE: escapeText(`${site.siteName?.en} · ${site.siteName?.nl}`),
    HEAD: [
      jsonLd({ '@type': 'WebSite', name: brandName('en'), alternateName: ['zzphelder.nl', site.siteName?.en], url: absolute('/') }),
      ...LANGS.map(lang => `    <link rel="alternate" hreflang="${lang}" href="${escapeHtml(absolute(`/${lang}/`))}">`),
      `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(absolute('/'))}">`,
      ...shareImageTags('en')
    ].join('\n'),
    SITE_NAME_EN: escapeText(site.siteName?.en || ''),
    SITE_NAME_NL: escapeText(site.siteName?.nl || '')
  }), { lang: 'en', basePath, now }));
  result.push({ lang: null, url: absolute('/'), file: 'index.html', indexable: false });

  // Sitemap with hreflang alternates, robots.txt, CNAME for custom domains.
  const xml = s => escapeHtml(s);
  const sitemapEntries = pages.map(page => {
    const alt = lang => absolute(pageFor(page.pairId, lang).path);
    return [
      '  <url>',
      `    <loc>${xml(absolute(page.path))}</loc>`,
      ...(page.meta.lastChecked ? [`    <lastmod>${page.meta.lastChecked}</lastmod>`] : []),
      ...LANGS.map(lang => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${xml(alt(lang))}"/>`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${xml(alt('en'))}"/>`,
      '  </url>'
    ].join('\n');
  });
  files.set('sitemap.xml', [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...sitemapEntries,
    '</urlset>',
    ''
  ].join('\n'));
  files.set('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${absolute('/sitemap.xml')}\n`);
  if (!parsedBase.hostname.endsWith('.github.io')) files.set('CNAME', `${parsedBase.hostname}\n`);

  // ---- write ---------------------------------------------------------------------------------
  fs.rmSync(out, { recursive: true, force: true });
  for (const [file, data] of files) {
    fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    fs.writeFileSync(path.join(out, file), data);
  }
  for (const dir of ['js', 'css', 'img']) fs.cpSync(path.join(root, dir), path.join(out, dir), { recursive: true });
  fs.copyFileSync(path.join(root, 'favicon.svg'), path.join(out, 'favicon.svg'));

  return { pages: result, warnings };
}

const isMain = process.argv[1] && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  build().then(({ pages, warnings }) => {
    for (const warning of warnings) console.warn(`warning: ${warning}`);
    console.log(`Built ${pages.length} pages into dist/`);
  }).catch(err => {
    console.error(err.message);
    process.exit(1);
  });
}
