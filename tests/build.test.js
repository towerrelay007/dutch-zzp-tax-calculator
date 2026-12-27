// tests/build.test.js — static site build (build.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { build } from '../build.js';
import { calculateZZPTax, TAX_CONFIG } from '../js/tax-engine.js';
import { TRANSLATIONS } from '../js/i18n.js';
import { CALCULATOR_DEFAULTS } from '../js/defaults.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = 'tests/fixtures/content';
const PARTNERS = path.join(ROOT, 'tests/fixtures/partners.json');
const SITE = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
const BASE_URL = SITE.baseUrl.replace(/\/$/, '');
const BASE_PATH = new URL(BASE_URL).pathname.replace(/\/$/, '');
const NOW = new Date(2026, 11, 5);

const tmp = prefix => fs.mkdtempSync(path.join(os.tmpdir(), `zzp-${prefix}-`));
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');

function decode(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

/** A throwaway project root with a modified site.json (for contactEmail / baseUrl tests). */
function tempRoot(siteOverrides) {
  const root = tmp('root');
  fs.writeFileSync(path.join(root, 'site.json'), JSON.stringify({ ...SITE, ...siteOverrides }, null, 2));
  fs.cpSync(path.join(ROOT, 'templates'), path.join(root, 'templates'), { recursive: true });
  for (const dir of ['js', 'css', 'img']) fs.cpSync(path.join(ROOT, dir), path.join(root, dir), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'favicon.svg'), path.join(root, 'favicon.svg'));
  fs.copyFileSync(path.join(ROOT, 'partners.json'), path.join(root, 'partners.json'));
  return root;
}

/** Writes fragments { 'en/a.html': '...' } into a fresh content dir and returns its path. */
function contentDir(files) {
  const dir = tmp('content');
  fs.mkdirSync(path.join(dir, 'en'));
  fs.mkdirSync(path.join(dir, 'nl'));
  for (const [file, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, file), body);
  return dir;
}

const fragment = (meta, body = '<p>Text.</p>') => `<!--meta ${JSON.stringify(meta)} -->\n${body}\n`;
const guidePair = (enBody, nlBody = '<p>Tekst.</p>') => ({
  'en/a.html': fragment({ pairId: 'a', slug: 'guide-a', type: 'guide', title: 'Guide A', description: 'Guide A text.', h1: 'Guide A', lastChecked: '2026-12-05' }, enBody),
  'nl/a.html': fragment({ pairId: 'a', slug: 'gids-a', type: 'guide', title: 'Gids A', description: 'Gids A tekst.', h1: 'Gids A', lastChecked: '2026-12-05' }, nlBody)
});

let fixtureBuild;
async function fixtureSite() {
  if (!fixtureBuild) {
    const outDir = tmp('dist');
    fixtureBuild = build({ root: ROOT, contentDir: FIXTURES, partnersFile: PARTNERS, outDir, now: NOW }).then(result => ({ outDir, result }));
  }
  return fixtureBuild;
}

function htmlFiles(dir, rel = '') {
  const out = [];
  for (const entry of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.join(rel, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(dir, r));
    else if (entry.name.endsWith('.html')) out.push(r);
  }
  return out;
}

const isNoindex = html => /<meta name="robots" content="noindex/.test(html);
const urlToFile = (outDir, url) => {
  assert.ok(url.startsWith(BASE_URL + '/'), `${url} must start with ${BASE_URL}/`);
  const rel = url.slice(BASE_URL.length);
  return path.join(outDir, rel, rel.endsWith('/') ? 'index.html' : '');
};
const textOf = (html, re) => { const m = re.exec(html); return m ? decode(m[1]) : null; };
const euro = (n, lang) => new Intl.NumberFormat(lang === 'nl' ? 'nl-NL' : 'en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Math.round(n));

test('writes calculator, redirect, 404, sitemap and robots', async () => {
  const { outDir, result } = await fixtureSite();
  for (const file of ['en/index.html', 'nl/index.html', 'index.html', '404.html', 'sitemap.xml', 'robots.txt',
    'en/guides/sample-guide/index.html', 'nl/gidsen/voorbeeld-gids/index.html',
    'en/sample-page/index.html', 'nl/voorbeeldpagina/index.html', 'en/guides/index.html', 'nl/gidsen/index.html', 'js/app.js', 'js/tax-engine.js', 'css/site.css', 'img/og.png', 'favicon.svg']) {
    assert.ok(fs.existsSync(path.join(outDir, file)), `${file} must exist`);
  }
  assert.ok(Array.isArray(result.pages) && Array.isArray(result.warnings));
  const en = result.pages.find(p => p.file === 'en/guides/sample-guide/index.html');
  assert.deepEqual({ lang: en.lang, url: en.url }, { lang: 'en', url: `${BASE_URL}/en/guides/sample-guide/` });
});

test('build succeeds with an empty content dir', async () => {
  const outDir = tmp('dist');
  const { pages } = await build({ root: ROOT, contentDir: contentDir({}), outDir, now: NOW });
  for (const file of ['en/index.html', 'nl/index.html', 'index.html', '404.html', 'sitemap.xml', 'robots.txt']) {
    assert.ok(fs.existsSync(path.join(outDir, file)), `${file} must exist`);
  }
  assert.ok(pages.some(p => p.file === 'en/index.html'));
});

test('calculator text is pre-rendered per language', async () => {
  const { outDir } = await fixtureSite();
  const nl = read(outDir, 'nl/index.html');
  const en = read(outDir, 'en/index.html');
  assert.ok(nl.includes(TRANSLATIONS.nl.hourlyRateLabel), 'nl page has the Dutch hourly rate label');
  assert.ok(en.includes(TRANSLATIONS.en.hourlyRateLabel), 'en page has the English hourly rate label');
  assert.ok(!nl.includes(TRANSLATIONS.en.hourlyRateLabel), 'nl page has no English hourly rate label');
  assert.match(nl, /<html lang="nl"/);
  assert.match(en, /<html lang="en"/);
  // attributes are kept: the element still carries its id and data-i18n key
  assert.match(nl, /<h1 data-i18n="appTitle"[^>]*>Nederlandse ZZP Belastingcalculator: 2025, 2026 en 2027<\/h1>/);
  assert.match(nl, /id="provisionalNote" data-i18n="provisionalNote"[^>]*>Voorlopige cijfers/);
  // language switch: links to the other language page
  assert.match(nl, new RegExp(`<a [^>]*id="langEN"[^>]*href="${BASE_PATH}/en/"`));
  assert.match(en, new RegExp(`<a [^>]*id="langNL"[^>]*href="${BASE_PATH}/nl/"`));
  assert.match(en, new RegExp(`<script type="module" src="${BASE_PATH}/js/app.js"></script>`));
});

test('every page loads the cookieless Cloudflare Web Analytics beacon', async () => {
  const { outDir } = await fixtureSite();
  for (const file of ['en/index.html', 'nl/index.html', '404.html']) {
    assert.match(read(outDir, file), /<script defer src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js" data-cf-beacon='\{"token": "[0-9a-f]{32}"\}'><\/script>/, file);
  }
});

test('calculator template inputs match the shared calculator defaults', () => {
  const tpl = read(ROOT, 'templates/calculator.html');
  const val = id => Number(new RegExp(`id="${id}" value="([^"]*)"`).exec(tpl)[1]);
  assert.equal(val('hourlyRate'), CALCULATOR_DEFAULTS.hourlyRate);
  assert.equal(val('billableHours'), CALCULATOR_DEFAULTS.billableHours);
  assert.equal(val('annualRevenue'), CALCULATOR_DEFAULTS.annualRevenue);
  assert.equal(val('expenses'), CALCULATOR_DEFAULTS.expenses);
  assert.equal(val('aov'), CALCULATOR_DEFAULTS.aov);
  assert.equal(val('pension'), CALCULATOR_DEFAULTS.pension);
  assert.equal(/id="urencriterium" checked/.test(tpl), CALCULATOR_DEFAULTS.urencriterium);
  assert.equal(/id="startersaftrek" checked/.test(tpl), CALCULATOR_DEFAULTS.startersaftrek);
});

test('SEO tags on every indexable page', async () => {
  const { outDir } = await fixtureSite();
  const titles = new Set();
  let indexable = 0;
  for (const file of htmlFiles(outDir)) {
    const html = read(outDir, file);
    if (file === 'index.html' || file === '404.html') {
      assert.ok(isNoindex(html), `${file} must be noindex`);
      continue;
    }
    assert.ok(!isNoindex(html), `${file} must be indexable`);
    indexable++;
    const title = textOf(html, /<title>([^<]*)<\/title>/);
    assert.ok(title && title.length <= 60, `${file}: title "${title}" must be 1..60 chars`);
    assert.ok(!titles.has(title), `${file}: duplicate title ${title}`);
    titles.add(title);
    const desc = textOf(html, /<meta name="description" content="([^"]*)">/);
    assert.ok(desc && desc.length <= 160, `${file}: description must be 1..160 chars`);
    const canonical = textOf(html, /<link rel="canonical" href="([^"]*)">/);
    assert.ok(canonical && canonical.startsWith(BASE_URL + '/'), `${file}: canonical on baseUrl`);
    assert.equal(urlToFile(outDir, canonical), path.join(outDir, file), `${file}: canonical points to itself`);
    for (const lang of ['en', 'nl', 'x-default']) {
      const href = textOf(html, new RegExp(`<link rel="alternate" hreflang="${lang}" href="([^"]*)">`));
      assert.ok(href, `${file}: hreflang ${lang}`);
      assert.ok(fs.existsSync(urlToFile(outDir, href)), `${file}: hreflang ${lang} → ${href} must exist`);
    }
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(blocks.length >= 1, `${file}: has JSON-LD`);
    for (const [, json] of blocks) assert.doesNotThrow(() => JSON.parse(json), `${file}: JSON-LD parses`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${file}: exactly one h1`);
    assert.match(html, /<meta property="og:title" content="[^"]+">/, `${file}: og:title`);
  }
  assert.equal(indexable, 10);
});

test('brand name ZZP Helder is in WebSite structured data and og:site_name', async () => {
  const { outDir } = await fixtureSite();
  const jsonLdOf = file => [...read(outDir, file).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json));
  const webSites = file => jsonLdOf(file).filter(obj => obj['@type'] === 'WebSite');
  const home = webSites('index.html');
  assert.equal(home.length, 1);
  assert.equal(home[0].name, 'ZZP Helder');
  assert.equal(home[0].url, `${BASE_URL}/`);
  for (const lang of ['en', 'nl']) {
    const file = `${lang}/index.html`;
    const [site] = webSites(file);
    assert.equal(site.name, 'ZZP Helder', file);
    assert.equal(site.url, `${BASE_URL}/`, `${file}: WebSite url is the domain home page`);
    assert.equal(site.inLanguage, lang, file);
    assert.ok(site.alternateName.includes('zzphelder.nl'), file);
    assert.ok(site.alternateName.includes(SITE.siteName[lang]), `${file}: localized siteName in alternateName`);
    assert.match(read(outDir, file), /<meta property="og:site_name" content="ZZP Helder">/, file);
  }
  assert.match(read(outDir, 'en/guides/sample-guide/index.html'), /<meta property="og:site_name" content="ZZP Helder">/);
});

test('JSON-LD types per page kind', async () => {
  const { outDir } = await fixtureSite();
  const types = file => [...read(outDir, file).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json)['@type']);
  assert.deepEqual(types('en/index.html'), ['WebSite', 'WebApplication']);
  assert.deepEqual(types('nl/index.html'), ['WebSite', 'WebApplication']);
  assert.deepEqual(types('en/guides/sample-guide/index.html'), ['Article', 'BreadcrumbList', 'FAQPage']);
  assert.deepEqual(types('nl/gidsen/voorbeeld-gids/index.html'), ['Article', 'BreadcrumbList']);
  assert.deepEqual(types('en/guides/index.html'), ['CollectionPage', 'BreadcrumbList']);
  assert.deepEqual(types('nl/gidsen/index.html'), ['CollectionPage', 'BreadcrumbList']);
});

test('meta and JSON-LD escape special characters', async () => {
  const { outDir } = await fixtureSite();
  const html = read(outDir, 'en/guides/sample-guide/index.html');
  const meta = JSON.parse(/<!--meta ([\s\S]*?) -->/.exec(read(ROOT, `${FIXTURES}/en/sample.html`))[1]);
  assert.equal(textOf(html, /<title>([^<]*)<\/title>/), meta.title);
  assert.equal(textOf(html, /<meta name="description" content="([^"]*)">/), meta.description);
  assert.equal(textOf(html, /<meta property="og:title" content="([^"]*)">/), meta.title);
  assert.ok(html.includes('&quot;Test&quot; &amp; €900'), 'title attribute values are escaped');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, j]) => j);
  assert.ok(blocks.every(b => !b.includes('</script')), 'JSON-LD cannot close its script tag');
  const article = JSON.parse(blocks[0]);
  assert.equal(article.headline, meta.h1);
  const faq = JSON.parse(blocks[2]);
  assert.equal(faq.mainEntity[0].name, meta.faq[0].q);
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, meta.faq[0].a);
  // FAQ is also visible on the page
  const visibleQ = [...html.matchAll(/<h3>([^<]*)<\/h3>/g)].map(m => decode(m[1]));
  assert.ok(visibleQ.includes(meta.faq[0].q), 'FAQ question is visible and escaped');
  assert.ok(html.includes('a test &amp; more?'));
});

test('all root-relative URLs carry the base path', async () => {
  const { outDir } = await fixtureSite();
  for (const file of htmlFiles(outDir)) {
    const html = read(outDir, file);
    const urls = [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map(m => m[1]);
    assert.ok(urls.length > 0, `${file} has root-relative URLs`);
    for (const url of urls) assert.ok(url.startsWith(`${BASE_PATH}/`), `${file}: ${url} must start with ${BASE_PATH}/`);
    assert.ok(!/(?:href|src)="\.\//.test(html), `${file}: no ./ relative URLs`);
    assert.ok(!html.includes('{{'), `${file}: no unreplaced placeholders`);
  }
});

test('subpath build: every root-relative URL carries the subpath', async () => {
  // BASE_PATH is '' on the custom domain, so the check above is vacuous there.
  // Build under a github.io subpath to make a missing {{base}} prefix fail.
  const SUBPATH = '/dutch-zzp-tax-calculator';
  const root = tempRoot({ baseUrl: `https://towerrelay007.github.io${SUBPATH}` });
  const outDir = tmp('dist');
  await build({ root, contentDir: path.join(ROOT, FIXTURES), partnersFile: PARTNERS, outDir, now: NOW });
  let checked = 0;
  for (const file of htmlFiles(outDir)) {
    const html = read(outDir, file);
    const urls = [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map(m => m[1]);
    assert.ok(urls.length > 0, `${file} has root-relative URLs`);
    for (const url of urls) assert.ok(url.startsWith(`${SUBPATH}/`), `${file}: ${url} must start with ${SUBPATH}/`);
    if (file !== 'index.html') assert.ok(urls.includes(`${SUBPATH}/css/site.css`), `${file}: stylesheet on the subpath`);
    assert.ok(html.includes(`<meta property="og:image" content="https://towerrelay007.github.io${SUBPATH}/img/og.png">`), `${file}: og:image on the subpath`);
    checked += urls.length;
  }
  assert.ok(checked > 0);
});

test('root redirect keeps hash and prefers hash lang', async () => {
  const { outDir } = await fixtureSite();
  const html = read(outDir, 'index.html');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  // Without "storage" the context has no localStorage at all, like a browser that blocks it.
  const run = (hash, language, storage) => {
    let target = null;
    const location = { hash, replace: url => { target = url; } };
    Object.defineProperty(location, 'href', { set: url => { target = url; }, get: () => 'x' });
    vm.runInNewContext(script, { location, navigator: { language }, ...(storage ? { localStorage: storage } : {}) });
    return target;
  };
  const stored = value => ({ getItem: key => key === 'zzp_lang' ? value : null });
  assert.equal(run('#lang=nl&year=2025', 'en-US'), `${BASE_PATH}/nl/#lang=nl&year=2025`);
  assert.equal(run('', 'nl-NL'), `${BASE_PATH}/nl/`);
  assert.equal(run('#rate=85', 'de-DE'), `${BASE_PATH}/en/#rate=85`);
  assert.equal(run('#lang=en', 'nl-NL'), `${BASE_PATH}/en/#lang=en`);
  // The language chosen earlier (zzp_lang) beats the browser language; the hash beats both.
  assert.equal(run('', 'en-US', stored('nl')), `${BASE_PATH}/nl/`);
  assert.equal(run('#rate=85', 'nl-NL', stored('en')), `${BASE_PATH}/en/#rate=85`);
  assert.equal(run('#lang=en', 'en-US', stored('nl')), `${BASE_PATH}/en/#lang=en`);
  assert.equal(run('', 'nl-NL', stored('de')), `${BASE_PATH}/nl/`);
  assert.equal(run('', 'nl-NL', stored(null)), `${BASE_PATH}/nl/`);
  assert.equal(run('', 'nl-NL', { getItem: () => { throw new Error('blocked'); } }), `${BASE_PATH}/nl/`);
  assert.ok(html.includes(`<a href="${BASE_PATH}/en/"`), 'English link present');
  assert.ok(html.includes(`<a href="${BASE_PATH}/nl/"`), 'Dutch link present');
  assert.ok(!/http-equiv="refresh"/i.test(html), 'no meta refresh');
  assert.match(html, /<link rel="alternate" hreflang="x-default" href="[^"]+">/);
});

// The old 2027 list, kept here so the marking mechanism stays tested while no real year is provisional.
const OLD_PROVISIONAL_2027 = ['b1Limit', 'b2Limit', 'r1', 'r2', 'r3', 'startersaftrek', 'maxAlgemeneHeffingskorting',
  'ahkThreshold', 'ahkRate', 'tariefsaanpassingRate', 'calculateArbeidskorting'];

/** Runs fn with 2027 marked provisional on the real config; always restores the real list. */
async function withProvisional2027(fn) {
  const original = TAX_CONFIG[2027].provisionalKeys;
  TAX_CONFIG[2027].provisionalKeys = [...OLD_PROVISIONAL_2027];
  try {
    return await fn();
  } finally {
    TAX_CONFIG[2027].provisionalKeys = original;
  }
}

test('real 2027 config: calc and cfg placeholders carry no provisional suffix', async () => {
  assert.deepEqual(TAX_CONFIG[2027].provisionalKeys, []);
  const { outDir } = await fixtureSite();
  for (const [file, suffix] of [['en/guides/sample-guide/index.html', '(provisional)'], ['nl/gidsen/voorbeeld-gids/index.html', '(voorlopig)']]) {
    const html = read(outDir, file);
    assert.ok(!html.includes(suffix), `${file} must not contain ${suffix}`);
  }
  assert.match(textOf(read(outDir, 'en/guides/sample-guide/index.html'), /<span id="calc-net-2027">([^<]*)<\/span>/), /^€[\d.,]+$/);
  const body = '<p id="net">{{calc year=2027 field=netAnnual}}</p><p id="sa">{{cfg year=2027 key=startersaftrek}}</p>';
  const page = await buildBankPage(body);
  const net = (html) => textOf(html, /<p id="net">([^<]*)<\/p>/);
  assert.ok(!/\((provisional|voorlopig)\)/.test(net(page.en)), net(page.en));
  assert.ok(!/\((provisional|voorlopig)\)/.test(net(page.nl)), net(page.nl));
});

test('calc and cfg placeholders use the engine', async () => {
  const outDir = tmp('dist');
  await withProvisional2027(() => build({ root: ROOT, contentDir: FIXTURES, partnersFile: PARTNERS, outDir, now: NOW }));
  const en = read(outDir, 'en/guides/sample-guide/index.html');
  const nl = read(outDir, 'nl/gidsen/voorbeeld-gids/index.html');
  const span = (html, id) => textOf(html, new RegExp(`<span id="${id}">([^<]*)</span>`));
  const d = CALCULATOR_DEFAULTS;
  const res = year => calculateZZPTax({
    taxYear: year, calculationMode: 'hourly', hourlyRate: 85, billableHours: 1400,
    annualRevenue: d.annualRevenue, operatingExpenses: d.expenses, aovInsurance: d.aov,
    pensionContribution: d.pension, hasUrencriterium: 1400 >= 1225, hasStartersaftrek: d.startersaftrek
  });
  assert.equal(span(en, 'calc-net'), euro(res(2026).netAnnual, 'en'));
  assert.equal(span(nl, 'calc-net'), euro(res(2026).netAnnual, 'nl'));
  assert.equal(span(en, 'calc-net-2027'), euro(res(2027).netAnnual, 'en') + ' (provisional)');
  assert.equal(span(en, 'cfg-za'), '€900');
  assert.ok(OLD_PROVISIONAL_2027.includes('startersaftrek'));
  assert.equal(span(en, 'cfg-sa'), '€10 (provisional)');
  assert.equal(span(nl, 'cfg-sa'), euro(10, 'nl') + ' (voorlopig)');
  assert.equal(span(en, 'cfg-r1'), '35.75%');
});

test('calc 2027: only fields that depend on a provisional key are marked', async () => {
  // 2027 is final in the real config; mark it provisional for this test so the mechanism stays covered.
  const cases = [
    // [params, marked]
    ['field=grossRevenue', false],
    ['field=operatingExpenses', false],
    ['field=totalExpenses', false],
    ['field=profitBeforeDeductions', false],
    ['field=pensionDeduction', false],
    ['field=aovDeduction', false],
    ['field=personalDeductions', false],
    ['field=zelfstandigenaftrek', false],
    ['field=totalEntrepreneurDeductions', false],
    ['field=profitAfterEntrepreneurDeductions', false],
    ['field=mkbWinstvrijstelling', false],
    ['field=taxableProfit', false],
    ['field=taxableIncomeBox1', false],
    ['field=zvwContribution', false],
    ['field=zvwRate', false],
    ['field=zvwCap', false],
    // startersaftrek is provisional in 2027 and only counts when sa=1
    ['field=startersaftrek', false],
    ['sa=1 field=startersaftrek', true],
    ['sa=1 field=totalEntrepreneurDeductions', true],
    ['sa=1 field=taxableProfit', true],
    ['sa=1 field=zvwContribution', true],
    ['sa=1 field=zelfstandigenaftrek', false],
    ['sa=1 field=grossRevenue', false],
    // brackets and credits
    ['field=box1BracketTax', true],
    ['field=tariefsaanpassing', true],
    ['field=box1GrossTax', true],
    ['field=algemeneHeffingskorting', true],
    ['field=arbeidskorting', true],
    ['field=totalTaxCredits', true],
    ['field=finalBox1Tax', true],
    ['field=netAnnual', true],
    ['field=netMonthly', true],
    ['field=netWeekly', true],
    ['field=netDaily', true],
    ['field=netHourly', true],
    ['field=effectiveTaxRate', true],
    ['field=netMargin', true]
  ];
  const body = cases.map(([params], i) => `<p id="c${i}">{{calc year=2027 ${params}}}</p>`).join('\n')
    + '\n<p id="old">{{calc year=2026 field=netAnnual}}</p>';
  const page = await withProvisional2027(() => buildBankPage(body));
  for (const [lang, suffix] of [['en', ' (provisional)'], ['nl', ' (voorlopig)']]) {
    const text = id => textOf(page[lang], new RegExp(`<p id="${id}">([^<]*)</p>`));
    cases.forEach(([params, marked], i) => assert.equal(text(`c${i}`).endsWith(suffix), marked, `${lang} ${params}: ${text(`c${i}`)}`));
    assert.ok(!text('old').includes(suffix), `${lang}: 2026 is final`);
  }
});

test('placeholders: unknown field, key or placeholder fails the build', async () => {
  for (const body of ['{{calc year=2026 field=nope}}', '{{cfg year=2027 key=nope}}', '{{cfg year=2027 key=calculateArbeidskorting}}',
    '{{calc year=2026 colour=red field=netAnnual}}', '{{whatever}}', '{{calc year=2031 field=netAnnual}}']) {
    await assert.rejects(
      build({ root: ROOT, contentDir: contentDir(guidePair(`<p>${body}</p>`)), outDir: tmp('dist'), now: NOW }),
      /placeholder|field|key|year|param/i, body);
  }
});

test('build fails on a root-relative link without base', async () => {
  await assert.rejects(
    build({ root: ROOT, contentDir: contentDir(guidePair('<p><a href="/en/">calc</a></p>')), outDir: tmp('dist'), now: NOW }),
    /root-relative/i);
});

test('build fails on bad meta, duplicate pairId and missing pair partner', async () => {
  const pair = guidePair('<p>x</p>');
  // Each case breaks one rule only, so each error must come from its own check.
  const b = pair['en/a.html'].replace('guide-a', 'guide-b').replace(/Guide A/g, 'Guide B');
  const cases = {
    'bad meta JSON': [{ ...pair, 'en/a.html': '<!--meta { not json } -->\n<p>x</p>' }, /en\/a\.html: bad meta JSON/],
    'no meta': [{ ...pair, 'en/a.html': '<p>x</p>' }, /en\/a\.html: must start with <!--meta/],
    'duplicate pairId': [{ ...pair, 'en/b.html': b }, /duplicate pairId "a" for en/],
    'missing partner': [{ 'en/a.html': pair['en/a.html'] }, /pairId "a" has no nl page/],
    'reserved pairId guides': [{ ...pair, 'en/a.html': pair['en/a.html'].replace('"pairId":"a"', '"pairId":"guides"') },
      /meta\.pairId "guides" is reserved/],
    'unknown related': [{ ...pair, 'en/a.html': pair['en/a.html'].replace('"lastChecked"', '"related":["nope"],"lastChecked"') },
      /related pairId "nope" does not exist/]
  };
  for (const [name, [files, message]] of Object.entries(cases)) {
    await assert.rejects(build({ root: ROOT, contentDir: contentDir(files), outDir: tmp('dist'), now: NOW }), message, name);
  }
  // b has its own title, so only the duplicate-pairId check can reject that case.
  assert.doesNotMatch(b, /Guide A/);
});

test('CNAME only for custom domains', async () => {
  const ghRoot = tempRoot({ baseUrl: 'https://towerrelay007.github.io/dutch-zzp-tax-calculator' });
  const ghOut = tmp('dist');
  await build({ root: ghRoot, contentDir: path.join(ROOT, FIXTURES), partnersFile: PARTNERS, outDir: ghOut, now: NOW });
  assert.ok(!fs.existsSync(path.join(ghOut, 'CNAME')), 'no CNAME for github.io');
  const root = tempRoot({ baseUrl: 'https://zzphelder.nl' });
  const outDir = tmp('dist');
  await build({ root, contentDir: path.join(ROOT, FIXTURES), partnersFile: PARTNERS, outDir, now: NOW });
  assert.equal(read(outDir, 'CNAME').trim(), 'zzphelder.nl');
  const html = read(outDir, 'en/index.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/zzphelder\.nl\/en\/">/);
  assert.match(html, /src="\/js\/app\.js"/);
});

test('contact email omitted when empty, shown when set', async () => {
  const emptyRoot = tempRoot({ contactEmail: '' });
  const emptyOut = tmp('dist');
  const empty = await build({ root: emptyRoot, contentDir: path.join(ROOT, FIXTURES), partnersFile: PARTNERS, outDir: emptyOut, now: NOW });
  assert.ok(empty.warnings.some(w => /contactEmail/.test(w)), 'warns about empty contactEmail');
  for (const file of htmlFiles(emptyOut)) assert.ok(!read(emptyOut, file).includes('mailto:'), `${file}: no contact`);

  const root = tempRoot({ contactEmail: 'ads@example.nl' });
  const outDir = tmp('dist');
  const { warnings } = await build({ root, contentDir: path.join(ROOT, FIXTURES), partnersFile: PARTNERS, outDir, now: NOW });
  assert.ok(!warnings.some(w => /contactEmail/.test(w)));
  for (const file of ['en/index.html', 'nl/index.html', 'en/guides/sample-guide/index.html']) {
    assert.ok(/<footer[\s\S]*mailto:ads@example\.nl[\s\S]*<\/footer>/.test(read(outDir, file)), `${file}: footer contact`);
  }
  for (const file of ['en/sample-page/index.html', 'nl/voorbeeldpagina/index.html']) {
    const main = /<main[\s\S]*<\/main>/.exec(read(outDir, file))[0];
    assert.ok(main.includes('mailto:ads@example.nl'), `${file}: contact block on type page`);
  }
});

test('no operator name', async () => {
  const allowed = ['baseUrl', 'brandName', 'siteName', 'contactEmail', 'nav', 'officialDomains', 'calculator'];
  for (const key of Object.keys(SITE)) assert.ok(allowed.includes(key), `site.json key ${key} is not allowed`);
  const layout = read(ROOT, 'templates/layout.html');
  assert.ok(!/author|owner|operator/i.test(layout), 'layout has no name field');
  const { outDir } = await fixtureSite();
  for (const file of htmlFiles(outDir)) {
    const visible = read(outDir, file).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]*>/g, ' ');
    assert.ok(!/towerrelay007/i.test(visible), `${file}: no account or operator name in visible text`);
    assert.ok(!/<meta name="author"/.test(read(outDir, file)), `${file}: no author meta`);
  }
});

const BRAND = ['the', 'tax'].join(''); // another site's brand; spelled in parts so this file does not match
test(`no ${BRAND} anywhere`, () => {
  const needle = BRAND;
  const skip = new Set(['.git', 'docs', 'node_modules', 'dist', '.superpowers']);
  const hits = [];
  const walk = dir => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return;
      throw error;
    }
    for (const entry of entries) {
      if (skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        // Other test files create and remove .site-test-* directories concurrently.
        // A disappeared fixture is not a source file to scan.
        try {
          if (fs.readFileSync(full, 'utf8').toLowerCase().includes(needle)) hits.push(path.relative(ROOT, full));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      }
    }
  };
  walk(ROOT);
  assert.deepEqual(hits, []);
});

test('sitemap lists every indexable page with hreflang alternates', async () => {
  const { outDir, result } = await fixtureSite();
  const xml = read(outDir, 'sitemap.xml');
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
  const blocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => m[1]);
  const locs = blocks.map(b => decode(/<loc>([^<]*)<\/loc>/.exec(b)[1])).sort();
  const indexable = htmlFiles(outDir).filter(f => !isNoindex(read(outDir, f)))
    .map(f => textOf(read(outDir, f), /<link rel="canonical" href="([^"]*)">/)).sort();
  assert.deepEqual(locs, indexable);
  assert.deepEqual(result.pages.filter(p => p.indexable).map(p => p.url).sort(), indexable);
  for (const b of blocks) {
    for (const lang of ['en', 'nl', 'x-default']) {
      const href = /href="([^"]*)"/.exec(b.split(`hreflang="${lang}"`)[1] || '');
      assert.ok(href, `sitemap entry has hreflang ${lang}`);
      assert.ok(fs.existsSync(urlToFile(outDir, decode(href[1]))));
    }
  }
  assert.equal(read(outDir, 'robots.txt').match(/^Sitemap: (.*)$/m)[1], `${BASE_URL}/sitemap.xml`);
});

test('guide pages show last-checked date, related guides and a calculator call-to-action', async () => {
  const { outDir } = await fixtureSite();
  const en = read(outDir, 'en/guides/sample-guide/index.html');
  assert.ok(en.includes('2026-12-05'), 'last checked date');
  assert.ok(en.includes(`href="${BASE_PATH}/en/sample-page/"`), 'related link to the sample page');
  assert.ok(en.includes(`href="${BASE_PATH}/en/#rate=85&amp;hours=1400"`), 'fragment {{base}} link replaced');
  assert.match(en, new RegExp(`<a [^>]*href="${BASE_PATH}/en/"[^>]*>[^<]*calculator`, 'i'), 'calculator call-to-action');
  assert.match(en, new RegExp(`<a [^>]*id="langNL"[^>]*href="${BASE_PATH}/nl/gidsen/voorbeeld-gids/"`), 'language switch to the pair');
});

// ---------------------------------------------------------------------------
// Task 4: partner (affiliate) system.
// ---------------------------------------------------------------------------

const fixturePartners = () => JSON.parse(fs.readFileSync(PARTNERS, 'utf8'));
const partner = id => fixturePartners().find(p => p.id === id);

function partnersFileWith(list) {
  const file = path.join(tmp('partners'), 'partners.json');
  fs.writeFileSync(file, typeof list === 'string' ? list : JSON.stringify(list));
  return file;
}

/** All partner links on a page: { id, href, rel, target }. */
function partnerLinks(html) {
  return [...html.matchAll(/<a\b[^>]*\sdata-partner="([^"]+)"[^>]*>/g)].map(([tag, id]) => {
    const attr = name => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? decode(m[1]) : null; };
    return { id, href: attr('href'), rel: attr('rel'), target: attr('target') };
  });
}
const allHrefs = dir => htmlFiles(dir).flatMap(f => [...read(dir, f).matchAll(/href="([^"]*)"/g)].map(m => decode(m[1])));
const disclosures = html => [...html.matchAll(/<p class="partner-disclosure[^"]*">([\s\S]*?)<\/p>/g)].map(m => decode(m[1]));

async function buildBankPage(body, partnersFile = PARTNERS) {
  const outDir = tmp('dist');
  await build({ root: ROOT, contentDir: contentDir(guidePair(body, body)), partnersFile, outDir, now: NOW });
  return { en: read(outDir, 'en/guides/guide-a/index.html'), nl: read(outDir, 'nl/gidsen/gids-a/index.html') };
}

const BANK_PAGES = ['en/sample-banks/index.html', 'nl/voorbeeldbanken/index.html'];

test('sponsored only for affiliate urls', async () => {
  const { outDir } = await fixtureSite();
  for (const file of BANK_PAGES) {
    const links = partnerLinks(read(outDir, file));
    const alpha = links.filter(l => l.id === 'alpha');
    assert.equal(alpha.length, 2, `${file}: alpha card and table row`);
    for (const l of alpha) assert.deepEqual(l, { id: 'alpha', href: partner('alpha').url, rel: 'sponsored noopener', target: '_blank' });
    // unpaid partners (empty url, or disclosureType "none") get no link at all
    for (const id of ['beta', 'delta']) assert.deepEqual(links.filter(l => l.id === id), [], `${file}: ${id}`);
    assert.ok(links.every(l => l.rel === 'sponsored noopener'), `${file}: every partner link is sponsored`);
  }
});

test('unpaid partners get no link in cards or table; paid partners keep their sponsored link', async () => {
  const { outDir } = await fixtureSite();
  for (const file of BANK_PAGES) {
    const html = read(outDir, file);
    const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map(m => decode(m[1]));
    for (const id of ['beta', 'delta']) {
      const p = partner(id);
      assert.ok(!new RegExp(`<a\\b[^>]*data-partner="${id}"`).test(html), `${file}: no link for ${id}`);
      assert.ok(!hrefs.includes(p.fallbackUrl), `${file}: no href to ${id} fallbackUrl`);
      assert.ok(html.includes(`data-partner-row="${id}"`), `${file}: ${id} row stays`);
      assert.ok(!/<a\b/.test(rowOf(html, id)), `${file}: ${id} row has no anchor`);
      assert.ok(rowOf(html, id).includes(`<th scope="row">${p.name}</th>`), `${file}: ${id} row shows the plain name`);
    }
    const beta = cardOf(html, 'beta');
    assert.ok(!/<a\b/.test(beta) && !beta.includes('target="_blank"'), `${file}: beta card has no link`);
    assert.ok(beta.includes('Beta Bank') && beta.includes('<ul>') && /best for|beste voor/i.test(beta), `${file}: beta card keeps its content`);
    for (const l of partnerLinks(html).filter(x => x.id === 'alpha')) assert.equal(l.rel, 'sponsored noopener');
    assert.ok(/data-partner-card="alpha"[\s\S]*?<a data-partner="alpha"[^>]*rel="sponsored noopener"/.test(html), `${file}: alpha card link`);
  }
});

test('sponsored links carry a visible label', async () => {
  const { outDir } = await fixtureSite();
  const html = read(outDir, 'en/sample-banks/index.html');
  const after = id => [...html.matchAll(new RegExp(`<a\\b[^>]*data-partner="${id}"[^>]*>[^<]*</a>( <span class="partner-label[^"]*">[^<]*</span>)?`, 'g'))];
  assert.ok(after('alpha').length === 2 && after('alpha').every(m => /affiliate link/.test(m[1] || '')), 'alpha labelled');
  assert.equal(after('beta').length + after('delta').length, 0, 'unpaid partners have no link to label');
});

test('changing url changes every link', async () => {
  const oldUrl = partner('alpha').url;
  const newUrl = 'https://track.example.com/alpha-new';
  const first = await fixtureSite();
  const outDir = tmp('dist');
  const changed = fixturePartners().map(p => p.id === 'alpha' ? { ...p, url: newUrl } : p);
  await build({ root: ROOT, contentDir: FIXTURES, partnersFile: partnersFileWith(changed), outDir, now: NOW });
  const before = allHrefs(first.outDir);
  const after = allHrefs(outDir);
  const count = (list, url) => list.filter(h => h === url).length;
  assert.equal(count(before, oldUrl), 4, 'card + table on both language pages');
  assert.equal(count(after, oldUrl), 0, 'no link keeps the old url');
  assert.equal(count(after, newUrl), count(before, oldUrl));
});

test('inactive partner appears nowhere', async () => {
  const { outDir } = await fixtureSite();
  const gamma = partner('gamma');
  const files = [...htmlFiles(outDir), 'sitemap.xml', 'robots.txt'];
  for (const file of files) {
    const text = read(outDir, file);
    for (const needle of ['Gamma', 'gamma', gamma.url, gamma.fallbackUrl]) {
      assert.ok(!text.includes(needle), `${file}: must not contain ${needle}`);
    }
  }
  assert.ok(read(outDir, BANK_PAGES[0]).includes('Beta Bank'), 'the active partners are there');
});

test('disclosure names paid brands only', async () => {
  const { outDir } = await fixtureSite();
  const en = read(outDir, 'en/sample-banks/index.html');
  const nl = read(outDir, 'nl/voorbeeldbanken/index.html');
  assert.deepEqual(disclosures(en), ['We earn a commission from Alpha Bank and Epsilon Bank if you open an account via these links. It does not change our ranking criteria.']);
  assert.deepEqual(disclosures(nl), ['Wij ontvangen commissie van Alpha Bank en Epsilon Bank als je via deze links een rekening opent. Dit verandert niets aan onze criteria voor de volgorde.']);
  assert.ok(en.indexOf('class="partner-disclosure') < en.indexOf('data-partner-block='), 'disclosure comes before the first partner block');
  assert.ok(en.indexOf('class="partner-disclosure') > en.indexOf('Intro text.'), 'disclosure is next to the block, not at the top of the body');

  // Only partners on that page are named.
  const one = await buildBankPage('<!-- partners:cards ids="alpha,beta" -->');
  assert.equal(disclosures(one.en).length, 1);
  assert.ok(disclosures(one.en)[0].includes('from Alpha Bank if'));
  assert.ok(!/Beta|Epsilon/.test(disclosures(one.en)[0]));

  // No paid partner on the page: no disclosure line.
  const none = await buildBankPage('<!-- partners:cards ids="beta,delta,gamma" -->');
  assert.deepEqual(disclosures(none.en), []);
  assert.deepEqual(disclosures(none.nl), []);
  assert.deepEqual(partnerLinks(none.en), []);

  // A referral partner is not called commission only.
  const referral = fixturePartners().map(p => p.id === 'alpha' ? { ...p, disclosureType: 'referral' } : p);
  const ref = await buildBankPage('<!-- partners:cards ids="alpha" -->', partnersFileWith(referral));
  assert.match(disclosures(ref.en)[0], /commission or referral bonus from Alpha Bank/);
  assert.match(ref.en, />\(referral link\)</);

  // Pages without markers get no disclosure line.
  assert.deepEqual(disclosures(read(outDir, 'en/guides/sample-guide/index.html')), []);
});

const paidBlocks = html => [...html.matchAll(/<div class="paid-links[^"]*" data-paid-links>[\s\S]*?<\/div>/g)].map(m => decode(m[0]));
const NO_PAID = {
  en: 'There are no paid links on this site at the moment. When there are, they are labelled and listed here.',
  nl: 'Op dit moment staan er geen betaalde links op deze site. Zodra die er zijn, worden ze gemarkeerd en hier vermeld.'
};

test('partners:disclosure lists exactly the paid partners', async () => {
  const marker = '<!-- partners:disclosure -->';
  const names = fixturePartners().map(p => p.name);
  const named = block => names.filter(name => block.includes(name));

  const unpaid = await buildBankPage(marker, partnersFileWith(fixturePartners().map(p => ({ ...p, url: '' }))));
  for (const [lang, html] of Object.entries(unpaid)) {
    assert.equal(paidBlocks(html).length, 1, `${lang}: one block`);
    assert.ok(paidBlocks(html)[0].includes(NO_PAID[lang]), `${lang}: no-paid-links sentence`);
    assert.deepEqual(named(paidBlocks(html)[0]), [], `${lang}: no brand names`);
  }

  // Only alpha is paid: epsilon loses its url, delta is "none", gamma is inactive, beta has no url.
  const one = await buildBankPage(marker, partnersFileWith(fixturePartners().map(p => p.id === 'epsilon' ? { ...p, url: '' } : p)));
  for (const [lang, html] of Object.entries(one)) {
    assert.deepEqual(named(paidBlocks(html)[0]), ['Alpha Bank'], lang);
    assert.ok(!paidBlocks(html)[0].includes(NO_PAID[lang]), lang);
    // The list is not a partner block: no links, no cards, no ranking note.
    assert.deepEqual(partnerLinks(html), []);
    assert.deepEqual(disclosures(html), []);
    assert.deepEqual(criteriaNotes(html), []);
  }
  assert.match(paidBlocks(one.en)[0], /commission/);
  assert.ok(!/referral/.test(paidBlocks(one.en)[0]));

  // Two paid partners, in priority order; a referral partner is not called commission only.
  const two = await buildBankPage(marker, partnersFileWith(fixturePartners().map(p => p.id === 'epsilon' ? { ...p, disclosureType: 'referral' } : p)));
  assert.deepEqual(named(paidBlocks(two.en)[0]), ['Alpha Bank', 'Epsilon Bank']);
  assert.match(paidBlocks(two.en)[0], /commission or referral bonus/);
  assert.match(paidBlocks(two.nl)[0], /commissie of een doorverwijsbonus/);

  // Next to a partner block, the block keeps its own disclosure line and criteria note.
  const mixed = await buildBankPage(`${marker}\n<p>x</p>\n<!-- partners:cards ids="alpha" -->`);
  assert.equal(disclosures(mixed.en).length, 1);
  assert.ok(mixed.en.indexOf('<p>x</p>') < mixed.en.indexOf('class="partner-disclosure'), 'intro stays with the cards');
});

test('the real disclosure pages follow partners.json', async () => {
  const brands = JSON.parse(fs.readFileSync(path.join(ROOT, 'partners.json'), 'utf8'));
  const buildReal = async list => {
    const outDir = tmp('dist');
    await build({ root: ROOT, partnersFile: partnersFileWith(list), outDir, now: NOW });
    return { en: read(outDir, 'en/disclosure/index.html'), nl: read(outDir, 'nl/openbaarmaking/index.html') };
  };
  const article = html => decode(/<article[\s\S]*<\/article>/.exec(html)[0]);
  const unpaid = await buildReal(brands.map(p => ({ ...p, url: '' })));
  for (const [lang, html] of Object.entries(unpaid)) {
    assert.ok(article(html).includes(NO_PAID[lang]), lang);
    for (const p of brands) assert.ok(!article(html).includes(p.name), `${lang}: ${p.name} is not typed by hand`);
  }
  const paid = await buildReal(brands.map(p => p.id === 'finom' ? { ...p, url: 'https://track.example.com/finom', disclosureType: 'affiliate', active: true } : { ...p, url: '' }));
  for (const [lang, html] of Object.entries(paid)) {
    assert.deepEqual(brands.filter(p => article(html).includes(p.name)).map(p => p.id), ['finom'], lang);
  }
});

test('unknown id in marker fails the build', async () => {
  for (const [body, message] of [
    ['<!-- partners:cards ids="alpha,nobank" -->', /unknown partner id "nobank"/],
    ['<!-- partners:cards -->', /bad partner marker/],
    ['<!-- partners:cards ids="" -->', /bad partner marker/],
    ['<!-- partners:tabel -->', /bad partner marker/],
    ['<!-- partner:table -->', /bad partner marker/]
  ]) {
    await assert.rejects(buildBankPage(body), message, body);
  }
});

test('table sorted by priority', async () => {
  const { outDir } = await fixtureSite();
  for (const file of BANK_PAGES) {
    const html = read(outDir, file);
    assert.deepEqual([...html.matchAll(/data-partner-row="([^"]+)"/g)].map(m => m[1]), ['beta', 'alpha', 'delta', 'epsilon'], file);
    // cards follow priority too, not the order in the marker
    assert.deepEqual([...html.matchAll(/data-partner-card="([^"]+)"/g)].map(m => m[1]), ['beta', 'alpha'], file);
  }
});

test('card and table text is in the page language', async () => {
  const { outDir } = await fixtureSite();
  const en = read(outDir, 'en/sample-banks/index.html');
  const nl = read(outDir, 'nl/voorbeeldbanken/index.html');
  const head = html => [...html.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map(m => decode(m[1]));
  assert.deepEqual(head(en), ['Name', 'Monthly fee from', 'Free plan', 'English app', 'Best for']);
  assert.deepEqual(head(nl), ['Naam', 'Maandkosten vanaf', 'Gratis pakket', 'Engelstalige app', 'Het beste voor']);
  assert.ok(en.includes('€7.99'), 'cents are kept');
  assert.ok(nl.includes(new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(7.99)));
  assert.ok(en.includes('Alpha feature &lt;one&gt; &amp; two'), 'partner text is escaped');
  assert.ok(en.includes('Alpha best for') && !en.includes('Alpha het beste voor'));
  assert.ok(nl.includes('Alpha functie') && !nl.includes('Alpha feature'));
  assert.ok(en.includes('5 December 2026') && nl.includes('5 december 2026'), 'the check date is shown');
});

test('invalid partners.json fails the build and keeps the old output', async () => {
  const change = (id, patch) => fixturePartners().map(p => p.id === id ? { ...p, ...patch } : p);
  const outDir = tmp('dist');
  fs.writeFileSync(path.join(outDir, 'keep.txt'), 'x');
  const cases = [
    ['not json', /bad JSON/],
    [{}, /must be a JSON array/],
    [change('alpha', { priority: 1 }), /duplicate priority 1/],
    [change('alpha', { id: 'beta' }), /duplicate id "beta"/],
    [change('alpha', { url: 'javascript:alert(1)' }), /url must be "" or an https URL/],
    [change('alpha', { fallbackUrl: '' }), /fallbackUrl must be an https URL/],
    [change('alpha', { disclosureType: 'paid' }), /disclosureType/],
    [change('alpha', { checkedAt: '2026-02-30' }), /checkedAt must be a real date/],
    [change('alpha', { monthlyFeeFrom: '0' }), /monthlyFeeFrom/],
    [change('alpha', { bestFor: { en: 'x' } }), /bestFor\.nl/],
    [change('alpha', { features: { en: ['x'], nl: [] } }), /features\.nl/],
    [change('alpha', { active: 'yes' }), /active must be true or false/],
    [change('alpha', { verified: undefined }), /verified must be true or false/],
    [change('alpha', { verified: 'no' }), /verified must be true or false/],
    [change('alpha', { rankingNote: { en: 'x' } }), /rankingNote\.nl/]
  ];
  for (const [list, message] of cases) {
    await assert.rejects(build({ root: ROOT, contentDir: FIXTURES, partnersFile: partnersFileWith(list), outDir, now: NOW }), message);
  }
  await assert.rejects(build({ root: ROOT, contentDir: FIXTURES, partnersFile: 'nope.json', outDir, now: NOW }), /nope\.json: file not found/);
  assert.ok(fs.existsSync(path.join(outDir, 'keep.txt')), 'a failed build does not remove the output');
});

const realPartners = () => JSON.parse(read(ROOT, 'partners.json'));

// Only shape and invariants: the owner edits urls, prices, dates and priorities in this file,
// and a normal edit must not block the deployment.
test('real partners.json is valid', async () => {
  const list = realPartners();
  assert.ok(Array.isArray(list) && list.length > 0);
  const fields = ['id', 'name', 'url', 'fallbackUrl', 'active', 'verified', 'priority', 'monthlyFeeFrom', 'freePlan', 'englishApp',
    'features', 'bestFor', 'disclosureType', 'sourceUrl', 'checkedAt'];
  const isHttps = v => new URL(v).protocol === 'https:';
  for (const p of list) {
    for (const field of fields) assert.ok(field in p, `${p.id}: ${field}`);
    assert.ok(p.url === '' || isHttps(p.url), `${p.id} url`);
    assert.ok(isHttps(p.fallbackUrl) && isHttps(p.sourceUrl), `${p.id} fallbackUrl and sourceUrl`);
    assert.match(p.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(new Date(`${p.checkedAt}T00:00:00Z`).toISOString().startsWith(p.checkedAt), `${p.id} checkedAt is a real date`);
    assert.equal(typeof p.verified, 'boolean');
    for (const lang of ['en', 'nl']) {
      assert.ok(p.features[lang].length > 0 && p.features[lang].every(f => f.trim()), `${p.id} features ${lang}`);
      assert.ok(p.bestFor[lang].trim(), `${p.id} bestFor ${lang}`);
    }
  }
  assert.equal(new Set(list.map(p => p.id)).size, list.length, 'ids are unique');
  assert.equal(new Set(list.map(p => p.priority)).size, list.length, 'priorities are unique');
  // The build accepts the real file as it is.
  const body = '<!-- partners:table -->';
  await build({ root: ROOT, contentDir: contentDir(guidePair(body, body)), outDir: tmp('dist'), now: NOW });
  assert.match(read(ROOT, 'README.md'), /^## .*Partners/m);
});

test('a copy of the real file: empty urls give no sponsored link, a pasted url gives one', async () => {
  const empty = realPartners().map(p => ({ ...p, url: '', active: true }));
  const body = `<!-- partners:cards ids="${empty.map(p => p.id).join(',')}" -->\n<!-- partners:table -->`;
  const before = await buildBankPage(body, partnersFileWith(empty));
  for (const [lang, html] of Object.entries(before)) {
    assert.deepEqual(partnerLinks(html), [], lang);
    assert.equal([...html.matchAll(/data-partner-card="/g)].length, empty.length, lang);
    assert.ok(!/sponsored/.test(html), lang);
    assert.deepEqual(disclosures(html), []);
    for (const p of empty.filter(x => x.rankingNote)) assert.ok(decode(html).includes(p.rankingNote[lang]), `${p.id} rankingNote ${lang}`);
  }
  const url = 'https://track.example.com/owner-link';
  const pasted = empty.map((p, i) => i === 0 ? { ...p, url, disclosureType: 'affiliate' } : p);
  const after = await buildBankPage(body, partnersFileWith(pasted));
  for (const html of Object.values(after)) {
    const own = partnerLinks(html).filter(l => l.id === pasted[0].id);
    assert.equal(own.length, 2);
    assert.ok(own.every(l => l.href === url && l.rel === 'sponsored noopener'));
    assert.equal(disclosures(html).length, 1);
  }
});

const UNVERIFIED = { en: "Prices not confirmed — check the bank's website", nl: 'Prijzen niet bevestigd — controleer de website van de bank' };
const cardOf = (html, id) => new RegExp(`data-partner-card="${id}">[\\s\\S]*?\\n    </div>`).exec(html)[0];
const rowOf = (html, id) => new RegExp(`<tr data-partner-row="${id}">.*</tr>`).exec(html)[0];

test('an unverified partner shows "prices not confirmed" instead of the check date', async () => {
  const { outDir } = await fixtureSite();
  for (const [file, lang] of [[BANK_PAGES[0], 'en'], [BANK_PAGES[1], 'nl']]) {
    const html = read(outDir, file);
    for (const block of [cardOf(html, 'beta'), rowOf(html, 'beta')]) {
      assert.ok(block.includes(UNVERIFIED[lang]), `${file}: beta is unverified`);
      assert.ok(!block.includes('<time'), `${file}: no check date for beta`);
    }
    for (const block of [cardOf(html, 'alpha'), rowOf(html, 'alpha')]) assert.ok(!block.includes(UNVERIFIED[lang]), file);
    assert.ok(cardOf(html, 'alpha').includes('<time datetime="2026-12-05">'), file);
  }
  // The table note does not claim a check for the unverified rows, and a table without any verified row still builds.
  assert.match(read(outDir, BANK_PAGES[0]), /Prices checked on 5 December 2026, except where a row says they are not confirmed/);
  const none = await buildBankPage('<!-- partners:table -->', partnersFileWith(fixturePartners().map(p => ({ ...p, verified: false }))));
  assert.ok(none.en.includes(UNVERIFIED.en) && !none.en.includes('Prices checked on'));
  assert.ok(none.nl.includes(UNVERIFIED.nl) && !none.nl.includes('Prijzen gecontroleerd op'));
});

const criteriaNotes = html => [...html.matchAll(/<p class="partner-criteria[^"]*">([\s\S]*?)<\/p>/g)].map(m => decode(m[1]));

test('cards and tables come with the ranking criteria, including the reference use', async () => {
  const cards = await buildBankPage('<!-- partners:cards ids="alpha" -->');
  const table = await buildBankPage('<!-- partners:table -->');
  const both = await buildBankPage('<!-- partners:cards ids="alpha" -->\n<!-- partners:table -->');
  for (const page of [cards, table, both]) {
    for (const [lang, patterns] of [
      ['en', [/payment fees/, /about 10 transfers and more than €2,500 sent per month/]],
      ['nl', [/betaalkosten/, /ongeveer 10 overschrijvingen en meer dan €2\.500 verzonden per maand/]]
    ]) {
      assert.equal(criteriaNotes(page[lang]).length, 1, `${lang}: one note per page`);
      for (const pattern of patterns) assert.match(criteriaNotes(page[lang])[0], pattern);
      assert.ok(page[lang].indexOf('class="partner-criteria') < page[lang].indexOf('data-partner-block='), 'before the first block');
    }
  }
  // A partner's own rankingNote is part of the note, only on pages that show the partner.
  assert.ok(!criteriaNotes(cards.en)[0].includes('Beta Bank'));
  assert.ok(criteriaNotes(table.en)[0].includes('Beta Bank is free below €2,500 sent per month.'));
  assert.ok(criteriaNotes(table.nl)[0].includes('Beta Bank is gratis onder €2.500 verzonden per maand.'));
  // No visible block, no note.
  const empty = await buildBankPage('<!-- partners:cards ids="gamma" -->');
  assert.deepEqual(criteriaNotes(empty.en), []);
});

test('a data-cite link to a partner is allowed and never sponsored', async () => {
  const page = await buildBankPage([
    '<p><a data-cite href="https://alpha.example.com/pricing">source</a>',
    '<a href="https://help.beta.example.com/a" rel="sponsored" data-cite="fees" title="a > b" target="_blank">help</a>',
    "<a data-cite rel=sponsored href='https://gamma.example.com/x'>old</a></p>"
  ].join('\n'));
  for (const html of Object.values(page)) {
    const cites = [...html.matchAll(/<a\b(?:"[^"]*"|'[^']*'|[^"'>])*>/g)].map(m => m[0]).filter(tag => /\sdata-cite/.test(tag));
    assert.equal(cites.length, 3);
    for (const tag of cites) {
      assert.deepEqual(tag.match(/\srel=[^\s>]+/g), [' rel="noopener"'], tag);
      assert.ok(!/sponsored/.test(tag), tag);
    }
    assert.ok(cites[1].includes('title="a > b"') && cites[1].includes('target="_blank"'), 'other attributes are kept');
    assert.deepEqual(disclosures(html), []);
  }
  for (const [body, message] of [
    // The paid link must come from a marker: a citation would print it without the sponsored label.
    [`<a data-cite href="${partner('alpha').url}">x</a>`, /data-cite.*affiliate url of partner "alpha"/],
    [`<a data-cite href="${partner('alpha').url.replace('&', '&amp;')}">x</a>`, /data-cite.*affiliate url of partner "alpha"/],
    ['<a data-citex href="https://alpha.example.com/">x</a>', /link to partner "alpha"/],
    ['<a title="data-cite" href="https://alpha.example.com/">x</a>', /link to partner "alpha"/],
    ['<area data-cite href="https://alpha.example.com/">', /link to partner "alpha"/],
    ['<a data-cite href="https://alpha.example.com/a">ok</a> <a href="https://alpha.example.com/b">no</a>', /link to partner "alpha"/]
  ]) {
    await assert.rejects(buildBankPage(body), message, body);
  }
});

test('a comment that starts with "partner" must be a valid marker', async () => {
  for (const body of ['<!-- partners table -->', '<!-- Partners:table -->', '<!--PARTNERS:table-->', '<!-- partners -->',
    '<!-- partner cards ids="alpha" -->', '<!--\n  partners:cards ids="alpha" extra -->', '<!-- partners:table all -->', '<!-- partners:disclosure all -->', '<!-- partner:disclosure -->', '<p>x</p>\n<!-- partners:table']) {
    await assert.rejects(buildBankPage(body), /bad partner marker/, body);
  }
  const ok = await buildBankPage('<!--partners:table-->\n<!-- a note about partners -->');
  assert.ok(ok.en.includes('data-partner-block="table"') && ok.en.includes('<!-- a note about partners -->'));
});

// ---------------------------------------------------------------------------
// Deferred findings from the Task 3 review.
// ---------------------------------------------------------------------------

test('calc placeholder: rev= without mode=annual fails the build', async () => {
  for (const body of ['{{calc year=2026 rev=60000 field=netAnnual}}', '{{calc year=2026 mode=hourly rev=60000 field=netAnnual}}']) {
    await assert.rejects(
      build({ root: ROOT, contentDir: contentDir(guidePair(`<p>${body}</p>`)), outDir: tmp('dist'), now: NOW }),
      /rev= needs mode=annual/, body);
  }
  const { en } = await buildBankPage('<p id="n">{{calc year=2026 mode=annual rev=60000 field=grossRevenue}}</p>');
  assert.equal(textOf(en, /<p id="n">([^<]*)<\/p>/), '€60,000');
});

test('lastChecked must be a real calendar date', async () => {
  for (const date of ['2026-13-45', '2026-02-30', '2027-02-29']) {
    const pair = guidePair('<p>x</p>');
    pair['en/a.html'] = pair['en/a.html'].replace('2026-12-05', date);
    await assert.rejects(build({ root: ROOT, contentDir: contentDir(pair), outDir: tmp('dist'), now: NOW }),
      /lastChecked must be a real date/, date);
  }
  const leap = guidePair('<p>x</p>');
  leap['en/a.html'] = leap['en/a.html'].replace('2026-12-05', '2028-02-29');
  await build({ root: ROOT, contentDir: contentDir(leap), outDir: tmp('dist'), now: NOW });
});

test('build refuses an outDir that would delete source', async () => {
  const guarded = ['content', 'tests', '.git', 'js', 'css', 'img', 'templates'];
  // A throwaway root: if the guard fails, only temp files are lost.
  for (const outDir of ['.', 'js', 'css', 'img', 'design', 'content', 'templates', 'tests', '.git', 'js/sub', 'tests/fixtures', 'link-to-js', 'drafts']) {
    const root = tempRoot({});
    for (const dir of ['content', 'tests', '.git', 'drafts']) fs.mkdirSync(path.join(root, dir));
    fs.symlinkSync(path.join(root, 'js'), path.join(root, 'link-to-js'));
    for (const dir of guarded) fs.writeFileSync(path.join(root, dir, 'keep.txt'), 'x');
    const contentDirOption = outDir === 'drafts' ? 'drafts/content' : 'content';
    await assert.rejects(build({ root, contentDir: contentDirOption, outDir, now: NOW }), /refusing to use .* as output directory/, outDir);
    for (const dir of guarded) assert.ok(fs.existsSync(path.join(root, dir, 'keep.txt')), `${outDir}: ${dir} is untouched`);
  }
  const root = tempRoot({});
  await build({ root, outDir: 'dist', now: NOW });
  assert.ok(fs.existsSync(path.join(root, 'dist/en/index.html')));
});

test('build refuses an outDir that is a file, docs, .github or a data file', async () => {
  for (const outDir of ['notes.txt', 'favicon.svg', 'partners.json', 'site.json', 'docs', 'docs/sub', '.github', 'data']) {
    const root = tempRoot({});
    for (const dir of ['docs', '.github', 'data']) fs.mkdirSync(path.join(root, dir));
    for (const file of ['notes.txt', 'docs/keep.txt', '.github/keep.txt']) fs.writeFileSync(path.join(root, file), 'x');
    fs.copyFileSync(path.join(root, 'partners.json'), path.join(root, 'data/banks.json'));
    const partnersFile = outDir === 'data' ? 'data/banks.json' : 'partners.json';
    await assert.rejects(build({ root, outDir, partnersFile, now: NOW }), /refusing to use .* as output directory/, outDir);
    for (const file of ['notes.txt', 'favicon.svg', 'partners.json', 'site.json', 'docs/keep.txt', '.github/keep.txt', 'data/banks.json']) {
      assert.ok(fs.statSync(path.join(root, file)).isFile(), `${outDir}: ${file} is untouched`);
    }
  }
  // The names are guarded even before they exist.
  for (const outDir of ['docs', '.github']) {
    await assert.rejects(build({ root: tempRoot({}), outDir, now: NOW }), /refusing to use/, outDir);
  }
});

test('calculator template has no UI text without a translation key', () => {
  const html = read(ROOT, 'templates/calculator.html').replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[\s\S]*?<\/script>/g, '');
  const stack = [];
  const loose = [];
  for (const token of html.split(/(<[^>]+>)/)) {
    const m = /^<(\/?)([a-zA-Z0-9]+)([\s\S]*?)(\/?)>$/.exec(token);
    if (m) {
      const [, close, name, attrs, selfClosing] = m;
      if (close) { while (stack.length && stack.pop().name !== name); continue; }
      for (const attr of ['title', 'aria-label', 'placeholder', 'alt']) {
        if (new RegExp(`\\s${attr}="`).test(attrs) && !new RegExp(`\\sdata-i18n-${attr}="`).test(attrs)) loose.push(`${name} ${attr}`);
      }
      if (!selfClosing && !['input', 'br', 'img', 'hr'].includes(name)) stack.push({ name, keyed: /\sdata-i18n="/.test(attrs) });
    } else if (/[A-Za-z]{2,}/.test(token) && !stack.some(s => s.keyed)) loose.push(token.trim());
  }
  assert.deepEqual(loose, []);
});

test('/nl/ calculator HTML has no English UI text, attributes included', async () => {
  const { outDir } = await fixtureSite();
  const nl = read(outDir, 'nl/index.html').replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<style\b[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const main = nl.slice(nl.indexOf('</nav>'), nl.indexOf('<footer'));
  const texts = [
    ...main.split(/<[^>]+>/),
    ...[...main.matchAll(/\s(?:title|aria-label|placeholder|alt)="([^"]*)"/g)].map(m => m[1])
  ].map(t => decode(t).trim()).filter(Boolean);
  const english = ['Presets', 'Tax Year', 'Tax Rate', 'Net Margin', 'Explanation', 'Reset all fields', 'Netherlands',
    'Net Income', 'Taxes', 'Operating Expenses', 'Link copied', 'hrs/wk', 'Healthcare', 'Personal Deductions', 'Taxable Income'];
  for (const text of texts) {
    for (const word of english) assert.ok(!text.includes(word), `English "${word}" in /nl/: ${text}`);
  }
  assert.ok(texts.includes(TRANSLATIONS.nl.presetsLabel));
  assert.ok(nl.includes(`aria-label="${TRANSLATIONS.nl.ariaAov}"`));
  assert.match(nl, new RegExp(`id="btnReset"[^>]*title="${TRANSLATIONS.nl.resetTitle}"`));
});

test('a hand-typed link to a partner fails the build, also for an inactive partner', async () => {
  // alpha is an active fixture partner, gamma the inactive one.
  for (const [href, id] of [
    ['https://www.alpha.example.com/business', 'alpha'],
    ['https://alpha.example.com/en-nl', 'alpha'],
    ['//help.alpha.example.com/en/articles/x', 'alpha'],
    ['https://gamma.example.com/business', 'gamma'],
    ['HTTPS://WWW.Gamma.Example.com/other', 'gamma']
  ]) {
    for (const body of [`<p><a href="${href}">x</a></p>`, `<p><a href='${href}'>x</a></p>`]) {
      await assert.rejects(buildBankPage(body), new RegExp(`link to partner "${id}".*use a partners marker`), body);
    }
  }
  // Other sites stay allowed, also when the host only ends in the same letters.
  await buildBankPage('<p><a href="https://www.belastingdienst.nl/">a</a> <a href="https://notalpha.example.com/">b</a> <a href="mailto:a@alpha.example.com">c</a></p>');
});

// ---------------------------------------------------------------------------
// Task 9: guides index pages, nav link and guide links on the calculator.
// ---------------------------------------------------------------------------

const INDEX = {
  en: { dir: 'guides', label: 'Guides', all: 'All guides', title: 'ZZP tax guides for freelancers in the Netherlands' },
  nl: { dir: 'gidsen', label: 'Gidsen', all: 'Alle gidsen', title: "Gidsen over belasting voor zzp'ers" }
};
const KEY_GUIDES = ['net-income', 'zelfstandigenaftrek', 'hourly-rate', 'voorlopige-aanslag', 'business-bank', 'net-income-tables'];

let realBuild;
async function realSite() {
  if (!realBuild) {
    const outDir = tmp('dist');
    realBuild = build({ root: ROOT, outDir, now: NOW }).then(() => ({ outDir }));
  }
  return realBuild;
}

/** Meta of the production guides of one language. */
const realGuides = lang => fs.readdirSync(path.join(ROOT, 'content', lang)).filter(f => f.endsWith('.html'))
  .map(f => JSON.parse(/^<!--meta\s+([\s\S]*?)\s+-->/.exec(read(ROOT, `content/${lang}/${f}`))[1]))
  .filter(meta => meta.type === 'guide');
const indexPath = lang => `${BASE_PATH}/${lang}/${INDEX[lang].dir}/`;
const guidePath = (lang, meta) => `${indexPath(lang)}${meta.slug}/`;
const indexFile = lang => `${lang}/${INDEX[lang].dir}/index.html`;
/** Everything between the site bar and the footer: the page's own content. */
const pageBody = html => html.slice(html.indexOf('</nav>'), html.indexOf('<footer'));
const links = html => [...html.matchAll(/<a\b[^>]*?\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)]
  .map(([tag, href, text]) => ({ tag, href: decode(href), text: decode(text.replace(/<[^>]*>/g, '')).trim() }));
const guidesBlock = html => /<section[^>]*\sdata-guides-block[^>]*>[\s\S]*?<\/section>/.exec(html)?.[0];

test("every guide is linked from its language's index", async () => {
  const { outDir } = await realSite();
  for (const lang of ['en', 'nl']) {
    const guides = realGuides(lang);
    assert.equal(guides.length, 17);
    const listed = links(/<main[\s\S]*<\/main>/.exec(read(outDir, indexFile(lang)))[0])
      .filter(l => l.href.startsWith(indexPath(lang)) && l.href !== indexPath(lang));
    assert.deepEqual(listed.map(l => l.href).sort(), guides.map(g => guidePath(lang, g)).sort(), `${lang}: index lists every guide once`);
    for (const g of guides) assert.equal(listed.find(l => l.href === guidePath(lang, g)).text, g.h1, `${lang} ${g.pairId}: h1 is the link text`);
  }
});

test('every guide has an incoming link from another page of the same language', async () => {
  const { outDir } = await realSite();
  for (const lang of ['en', 'nl']) {
    // The index, the site bar and the footer do not count: the index lists everything by construction.
    const sources = htmlFiles(outDir).filter(f => f.startsWith(`${lang}/`) && f !== indexFile(lang))
      .map(f => ({ url: `${BASE_PATH}/${f.replace(/index\.html$/, '')}`, hrefs: links(pageBody(read(outDir, f))).map(l => l.href.split('#')[0]) }));
    const orphans = realGuides(lang).filter(g => !sources.some(s => s.url !== guidePath(lang, g) && s.hrefs.includes(guidePath(lang, g))));
    assert.deepEqual(orphans.map(g => g.pairId), [], `${lang}: orphan guides`);
  }
});

test('guides index pages: SEO, order, descriptions and structured data', async () => {
  const { outDir } = await realSite();
  for (const lang of ['en', 'nl']) {
    const html = read(outDir, indexFile(lang));
    const url = `${BASE_URL}/${lang}/${INDEX[lang].dir}/`;
    const title = textOf(html, /<title>([^<]*)<\/title>/);
    const description = textOf(html, /<meta name="description" content="([^"]*)">/);
    assert.equal(title, INDEX[lang].title);
    assert.ok(title.length <= 60 && description.length > 0 && description.length <= 160);
    assert.equal(textOf(html, /<link rel="canonical" href="([^"]*)">/), url);
    for (const [hreflang, target] of [['en', 'en/guides'], ['nl', 'nl/gidsen'], ['x-default', 'en/guides']]) {
      assert.equal(textOf(html, new RegExp(`<link rel="alternate" hreflang="${hreflang}" href="([^"]*)">`)), `${BASE_URL}/${target}/`);
    }
    assert.deepEqual([...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map(m => decode(m[1])), [INDEX[lang].title]);
    assert.ok(/<p[^>]*\sdata-guides-intro[^>]*>[^<]{40,}<\/p>/.test(html), `${lang}: intro paragraph`);

    const main = /<main[\s\S]*<\/main>/.exec(html)[0];
    const guides = realGuides(lang);
    const items = [...main.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(m => m[1]);
    const order = items.map(item => guides.find(g => guidePath(lang, g) === links(item)[0].href));
    assert.equal(order.length, guides.length);
    assert.equal(order[0].pairId, 'zzp-meaning');
    assert.equal(order[order.findIndex(guide => guide.pairId === 'net-income-tables') + 1].pairId, 'zzp-alongside-job');
    assert.equal(order[order.findIndex(guide => guide.pairId === 'aov-pension') + 1].pairId, 'zzp-after-aow');
    assert.equal(order.at(-1).pairId, 'business-bank');
    items.forEach((item, i) => assert.equal(decode(textOf(item, /<p[^>]*>([^<]*)<\/p>/) ?? ''), order[i].description, `${lang} ${order[i].pairId}: description`));

    const [collection, crumbs] = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, j]) => JSON.parse(j));
    assert.equal(collection['@type'], 'CollectionPage');
    assert.equal(collection.url, url);
    assert.deepEqual(collection.mainEntity.itemListElement.map(i => i.url), order.map(g => `${BASE_URL}/${lang}/${INDEX[lang].dir}/${g.slug}/`));
    assert.deepEqual(crumbs.itemListElement.map(i => i.item), [`${BASE_URL}/${lang}/`, url]);

    const other = lang === 'en' ? 'nl' : 'en';
    assert.match(html, new RegExp(`<a [^>]*id="lang${other.toUpperCase()}"[^>]*href="${indexPath(other)}"`), 'language switch to the other index');
  }
});

test('the site nav links to the guides index on every page', async () => {
  const { outDir } = await realSite();
  for (const file of htmlFiles(outDir)) {
    if (file === 'index.html') continue;
    const lang = file.startsWith('nl/') ? 'nl' : 'en';
    const bar = /<nav[\s\S]*?<\/nav>/.exec(read(outDir, file))[0];
    const link = links(bar).find(l => l.href === indexPath(lang));
    assert.equal(link?.text, INDEX[lang].label, `${file}: nav link to the guides index`);
    assert.equal(/aria-current="page"/.test(link.tag), file === indexFile(lang), `${file}: aria-current only on the index`);
  }
});

test('the calculator page links the key guides and the index below the calculator', async () => {
  const { outDir } = await realSite();
  for (const lang of ['en', 'nl']) {
    const html = read(outDir, `${lang}/index.html`);
    const block = guidesBlock(html);
    assert.ok(block, `${lang}: guides block`);
    assert.ok(html.indexOf(block) > html.indexOf('</main>') && html.indexOf(block) < html.indexOf('<footer'), `${lang}: below the calculator`);
    assert.equal(textOf(block, /<h2[^>]*>([^<]*)<\/h2>/), INDEX[lang].label);
    const guides = realGuides(lang);
    const expected = KEY_GUIDES.map(id => guides.find(g => g.pairId === id)).map(g => [guidePath(lang, g), g.h1]);
    const found = links(block).map(l => [l.href, l.text]);
    assert.deepEqual(found.slice(0, -1), expected);
    assert.equal(found.at(-1)[0], indexPath(lang));
    assert.ok(found.at(-1)[1].startsWith(INDEX[lang].all), `${lang}: "${INDEX[lang].all}" link`);
  }
});

test('guides index and calculator block follow the content and base URL', async () => {
  // Without guides: the index exists (the nav links to it), with no empty list and no calculator block.
  const empty = tmp('dist');
  await build({ root: ROOT, contentDir: contentDir({}), outDir: empty, now: NOW });
  assert.ok(!/<ul/.test(/<main[\s\S]*<\/main>/.exec(read(empty, 'en/guides/index.html'))[0]));
  assert.equal(guidesBlock(read(empty, 'en/index.html')), undefined);

  // A guide outside the fixed order is still listed; its text is escaped. Custom domain: no base path.
  const root = tempRoot({ baseUrl: 'https://zzphelder.nl' });
  const outDir = tmp('dist');
  const files = guidePair('<p>Text.</p>');
  files['en/a.html'] = fragment({ pairId: 'a', slug: 'guide-a', type: 'guide', title: 'Guide A', description: 'A "quoted" <b> & more.', h1: 'Guide <A> & co', lastChecked: '2026-12-05' });
  await build({ root, contentDir: contentDir(files), outDir, now: NOW });
  const index = read(outDir, 'en/guides/index.html');
  assert.ok(index.includes('href="/en/guides/guide-a/"'));
  assert.ok(index.includes('>Guide &lt;A&gt; &amp; co</a>'));
  assert.ok(index.includes('A &quot;quoted&quot; &lt;b&gt; &amp; more.</p>'));
  assert.ok(guidesBlock(read(outDir, 'en/index.html')).includes('href="/en/guides/"'));
});

/** The fixture site and the real content: real fragments may use other classes. */
const bothSites = async () => [(await fixtureSite()).outDir, (await realSite()).outDir];

// Classes that are not Tailwind utilities: styled in the <style> of layout.html, or only hooks.
const CUSTOM_CLASSES = new Set([
  'active', 'font-mono-num', 'lang-btn', 'left-card', 'main-grid', 'paid-links', 'partner-card', 'partner-cards',
  'partner-criteria', 'partner-disclosure', 'partner-label', 'partner-table', 'partner-unverified', 'preset-chip',
  'prose', 'right-card', 'tab-btn', 'tip-box', 'tip-bubble', 'tip-container', 'year-btn'
]);

test('pages use the precompiled stylesheet, not the Tailwind browser CDN', async () => {
  for (const outDir of await bothSites()) {
    assert.ok(fs.existsSync(path.join(outDir, 'css/site.css')), 'css/site.css is in the output');
    for (const file of htmlFiles(outDir)) {
      const html = read(outDir, file);
      assert.ok(!html.includes('@tailwindcss/browser') && !html.includes('cdn.jsdelivr.net/npm/@tailwindcss'), `${file}: no Tailwind CDN`);
      assert.ok(!/jsdelivr/i.test(html), `${file}: the site no longer uses jsDelivr, so no page may say so`);
      // The root redirect does not use the layout and has no Tailwind classes.
      if (file !== 'index.html') assert.ok(html.includes(`<link rel="stylesheet" href="${BASE_PATH}/css/site.css">`), `${file}: links site.css`);
    }
  }
});

test('every class in the pages and in app.js is in css/site.css (run `npm run css`)', async () => {
  const tokens = new Set();
  for (const outDir of await bothSites()) {
    for (const file of htmlFiles(outDir)) {
      for (const [, list] of read(outDir, file).matchAll(/\sclass="([^"]*)"/g)) {
        for (const token of decode(list).split(/\s+/)) if (token) tokens.add(token);
      }
    }
  }
  for (const [, args] of read(ROOT, 'js/app.js').matchAll(/classList\.(?:add|remove|toggle)\(([^)]*)\)/g)) {
    for (const [, token] of args.matchAll(/'([^']+)'/g)) tokens.add(token);
  }
  const css = read(ROOT, 'css/site.css');
  // A class selector as CSS writes it: "sm:py-1.5" is ".sm\:py-1\.5".
  const inCss = token => {
    const selector = '.' + token.replace(/[^\w-]/g, '\\$&').replace(/^\d/, d => `\\3${d} `);
    return new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w\\\\-])').test(css);
  };
  assert.ok(tokens.size > 100, 'the scan found the classes');
  assert.deepEqual([...tokens].filter(token => !CUSTOM_CLASSES.has(token) && !inCss(token)).sort(), []);
});

test('every page has the share image and a large twitter card', async () => {
  const image = `${BASE_URL}/img/og.png`;
  assert.ok(image.startsWith('https://'), 'share image URL is absolute https');
  for (const outDir of await bothSites()) {
    const png = fs.readFileSync(path.join(outDir, 'img/og.png'));
    assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    assert.ok(png.length < 150 * 1024, `og.png is ${png.length} bytes`);
    for (const file of htmlFiles(outDir)) {
      const html = read(outDir, file);
      const values = (attr, name) => [...html.matchAll(new RegExp(`<meta ${attr}="${name}" content="([^"]*)">`, 'g'))].map(m => decode(m[1]));
      assert.deepEqual(values('property', 'og:image'), [image], `${file}: og:image`);
      assert.deepEqual(values('property', 'og:image:width'), ['1200'], `${file}: og:image:width`);
      assert.deepEqual(values('property', 'og:image:height'), ['630'], `${file}: og:image:height`);
      assert.deepEqual(values('name', 'twitter:card'), ['summary_large_image'], `${file}: twitter:card`);
      assert.deepEqual(values('name', 'twitter:image'), [image], `${file}: twitter:image`);
      const lang = /<html lang="([a-z]+)"/.exec(html)[1];
      const alt = values('property', 'og:image:alt');
      assert.equal(alt.length, 1, `${file}: og:image:alt`);
      assert.match(alt[0], lang === 'nl' ? /Belastingcalculator voor/ : /Tax Calculator for/, `${file}: alt in the page language`);
    }
  }
});
