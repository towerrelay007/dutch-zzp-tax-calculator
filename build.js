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
 *
 * Fragment meta: { pairId, slug, type: "guide"|"page", title, description, h1, lastChecked,
 *   related?: [pairId], faq?: [{ q, a }] }. Guides → /en/guides/<slug>/, /nl/gidsen/<slug>/;
 *   pages → /en/<slug>/, /nl/<slug>/. Pages with the same pairId are hreflang pairs.
 *
 * Placeholders in fragments (body and meta text) and templates:
 *   {{base}}                         path of site.json baseUrl (e.g. /dutch-zzp-tax-calculator)
 *   {{calc year=2026 rate=85 … field=netAnnual}}  calculateZZPTax result, € in the page language
 *   {{cfg year=2027 key=zelfstandigenaftrek}}      TAX_CONFIG value (€, or % for rates)
 *   Provisional values get " (provisional)" / " (voorlopig)".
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
const UI = {
  en: {
    lastChecked: 'Last checked', related: 'Related guides', faq: 'Frequently asked questions',
    ctaTitle: 'Calculate your own numbers', ctaText: 'Enter your rate, hours and costs to see your net income for 2025, 2026 and 2027.',
    ctaLink: 'Open the ZZP tax calculator', contact: 'Contact', breadcrumb: 'Breadcrumb', nav: 'Main navigation',
    notFoundTitle: 'Page not found', notFoundText: 'This page does not exist (any more).'
  },
  nl: {
    lastChecked: 'Laatst gecontroleerd', related: 'Gerelateerde gidsen', faq: 'Veelgestelde vragen',
    ctaTitle: 'Reken je eigen cijfers uit', ctaText: 'Vul je uurtarief, uren en kosten in en zie je netto inkomen voor 2025, 2026 en 2027.',
    ctaLink: 'Open de zzp-belastingcalculator', contact: 'Contact', breadcrumb: 'Kruimelpad', nav: 'Hoofdnavigatie',
    notFoundTitle: 'Pagina niet gevonden', notFoundText: 'Deze pagina bestaat niet (meer).'
  }
};

// calc parameter → [engine input, kind]. Names match the calculator's URL hash.
const CALC_PARAMS = {
  year: 'year', rate: 'number', hours: 'number', rev: 'number', exp: 'number', aov: 'number',
  pension: 'number', uc: 'flag', sa: 'flag', mode: 'mode', field: 'field'
};
// Result fields that are percentages: multiplier to get a percent number.
const PERCENT_FIELDS = { effectiveTaxRate: 1, netMargin: 1, zvwRate: 100 };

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
  return TAX_CONFIG[year].provisionalKeys.length > 0 ? text + PROVISIONAL[lang] : text;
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

/** Replaces the content of every data-i18n element with its translation (attributes kept). */
function prerenderI18n(html, lang) {
  const open = /<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>/g;
  let out = '';
  let pos = 0;
  let m;
  while ((m = open.exec(html))) {
    const [tag, name, key] = m;
    const text = TRANSLATIONS[lang][key];
    if (typeof text !== 'string') throw new BuildError(`calculator: no ${lang} translation for data-i18n="${key}"`);
    const start = m.index + tag.length;
    const end = findClose(html, name, start);
    out += html.slice(pos, start) + escapeText(text);
    pos = end;
    open.lastIndex = end;
  }
  return out + html.slice(pos);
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
    if (meta.pairId === 'calculator') problems.push('meta.pairId "calculator" is reserved');
    if (typeof meta.slug === 'string' && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) problems.push('meta.slug must match [a-z0-9-]+');
    if (meta.type === 'page' && RESERVED_SLUGS.has(meta.slug)) problems.push(`meta.slug "${meta.slug}" is reserved`);
    if (meta.type === 'guide' && meta.lastChecked === undefined) problems.push('meta.lastChecked is required for guides');
    if (meta.lastChecked !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(meta.lastChecked)) problems.push('meta.lastChecked must be YYYY-MM-DD');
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

export async function build({ root = process.cwd(), contentDir = 'content', outDir = 'dist', now = new Date() } = {}) {
  root = path.resolve(root);
  const out = path.resolve(root, outDir);
  const content = path.resolve(root, contentDir);
  if (out === root || root.startsWith(out + path.sep) || out === path.parse(out).root) {
    throw new Error(`refusing to use ${out} as output directory`);
  }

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

  // ---- pages -------------------------------------------------------------------------------
  const pages = [];
  for (const lang of LANGS) {
    const text = site.calculator?.[lang] || {};
    pages.push({
      kind: 'calculator', lang, pairId: 'calculator', path: `/${lang}/`, source: 'templates/calculator.html',
      meta: { title: text.title, description: text.description, h1: TRANSLATIONS[lang].appTitle }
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
      if (page.body !== undefined) page.body = renderPlaceholders(page.body, ctx);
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
  const contactLine = lang => contactEmail
    ? `<span>${UI[lang].contact}: <a href="mailto:${escapeHtml(contactEmail)}" class="text-blue-600 hover:text-blue-800 underline">${escapeText(contactEmail)}</a></span>`
    : '';

  function seoHead(page) {
    const url = absolute(page.path);
    const alt = lang => absolute(pageFor(page.pairId, lang).path);
    const { title, description } = page.meta;
    const lines = [
      `    <link rel="canonical" href="${escapeHtml(url)}">`,
      ...LANGS.map(lang => `    <link rel="alternate" hreflang="${lang}" href="${escapeHtml(alt(lang))}">`),
      `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(alt('en'))}">`,
      `    <meta property="og:type" content="${page.kind === 'guide' ? 'article' : 'website'}">`,
      `    <meta property="og:site_name" content="${escapeHtml(site.siteName?.[page.lang] || '')}">`,
      `    <meta property="og:title" content="${escapeHtml(title)}">`,
      `    <meta property="og:description" content="${escapeHtml(description)}">`,
      `    <meta property="og:url" content="${escapeHtml(url)}">`,
      `    <meta property="og:locale" content="${OG_LOCALE[page.lang]}">`,
      ...LANGS.filter(l => l !== page.lang).map(l => `    <meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`),
      `    <meta name="twitter:card" content="summary">`,
      `    <meta name="twitter:title" content="${escapeHtml(title)}">`,
      `    <meta name="twitter:description" content="${escapeHtml(description)}">`
    ];
    const calcUrl = absolute(pageFor('calculator', page.lang).path);
    if (page.kind === 'calculator') {
      lines.push(jsonLd({
        '@type': 'WebApplication', name: site.siteName?.[page.lang], url, description, inLanguage: page.lang,
        applicationCategory: 'FinanceApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript',
        isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }
      }));
    } else if (page.kind === 'guide') {
      lines.push(jsonLd({
        '@type': 'Article', headline: page.meta.h1, description, inLanguage: page.lang, url, mainEntityOfPage: url,
        dateModified: page.meta.lastChecked, isPartOf: { '@type': 'WebSite', name: site.siteName?.[page.lang], url: calcUrl }
      }));
      lines.push(jsonLd({
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: navLabels[page.lang]?.calculator || site.siteName?.[page.lang], item: calcUrl },
          { '@type': 'ListItem', position: 2, name: page.meta.h1, item: url }
        ]
      }));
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
      parts.push(`                <nav aria-label="${ui.breadcrumb}" class="text-xs text-slate-500 mb-3"><a href="${escapeHtml(local(calc.path))}" class="hover:text-blue-700 underline">${escapeText(navLabels[page.lang]?.calculator || site.siteName?.[page.lang])}</a> › <span>${escapeText(page.meta.h1)}</span></nav>`);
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
    const content = page.kind === 'calculator'
      ? prerenderI18n(calculatorTpl, page.lang)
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
    head: '    <meta name="robots" content="noindex">',
    content: `        <main class="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90">\n${notFound}\n        </main>`,
    current: null, langHrefs: { en: local('/en/'), nl: local('/nl/') }
  }));
  result.push({ lang: null, url: absolute('/404.html'), file: '404.html', indexable: false });

  files.set('index.html', renderPlaceholders(fill(redirectTpl, {
    TITLE: escapeText(`${site.siteName?.en} · ${site.siteName?.nl}`),
    HEAD: [
      ...LANGS.map(lang => `    <link rel="alternate" hreflang="${lang}" href="${escapeHtml(absolute(`/${lang}/`))}">`),
      `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(absolute('/'))}">`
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
  fs.cpSync(path.join(root, 'js'), path.join(out, 'js'), { recursive: true });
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
