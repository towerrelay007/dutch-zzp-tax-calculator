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
  fs.cpSync(path.join(ROOT, 'js'), path.join(root, 'js'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'favicon.svg'), path.join(root, 'favicon.svg'));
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
    fixtureBuild = build({ root: ROOT, contentDir: FIXTURES, outDir, now: NOW }).then(result => ({ outDir, result }));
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
    'en/sample-page/index.html', 'nl/voorbeeldpagina/index.html', 'js/app.js', 'js/tax-engine.js', 'favicon.svg']) {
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
  assert.match(nl, /<h1 data-i18n="appTitle"[^>]*>Nederlandse ZZP Belastingcalculator<\/h1>/);
  assert.match(nl, /id="provisionalNote" data-i18n="provisionalNote"[^>]*>Voorlopige cijfers/);
  // language switch: links to the other language page
  assert.match(nl, new RegExp(`<a [^>]*id="langEN"[^>]*href="${BASE_PATH}/en/"`));
  assert.match(en, new RegExp(`<a [^>]*id="langNL"[^>]*href="${BASE_PATH}/nl/"`));
  assert.match(en, new RegExp(`<script type="module" src="${BASE_PATH}/js/app.js"></script>`));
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
    assert.match(html, /<meta name="twitter:card" content="summary">/, `${file}: twitter:card`);
  }
  assert.equal(indexable, 6);
});

test('JSON-LD types per page kind', async () => {
  const { outDir } = await fixtureSite();
  const types = file => [...read(outDir, file).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json)['@type']);
  assert.deepEqual(types('en/index.html'), ['WebApplication']);
  assert.deepEqual(types('en/guides/sample-guide/index.html'), ['Article', 'BreadcrumbList', 'FAQPage']);
  assert.deepEqual(types('nl/gidsen/voorbeeld-gids/index.html'), ['Article', 'BreadcrumbList']);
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

test('root redirect keeps hash and prefers hash lang', async () => {
  const { outDir } = await fixtureSite();
  const html = read(outDir, 'index.html');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  const run = (hash, language) => {
    let target = null;
    const location = { hash, replace: url => { target = url; } };
    Object.defineProperty(location, 'href', { set: url => { target = url; }, get: () => 'x' });
    vm.runInNewContext(script, { location, navigator: { language } });
    return target;
  };
  assert.equal(run('#lang=nl&year=2025', 'en-US'), `${BASE_PATH}/nl/#lang=nl&year=2025`);
  assert.equal(run('', 'nl-NL'), `${BASE_PATH}/nl/`);
  assert.equal(run('#rate=85', 'de-DE'), `${BASE_PATH}/en/#rate=85`);
  assert.equal(run('#lang=en', 'nl-NL'), `${BASE_PATH}/en/#lang=en`);
  assert.ok(html.includes(`<a href="${BASE_PATH}/en/"`), 'English link present');
  assert.ok(html.includes(`<a href="${BASE_PATH}/nl/"`), 'Dutch link present');
  assert.ok(!/http-equiv="refresh"/i.test(html), 'no meta refresh');
  assert.match(html, /<link rel="alternate" hreflang="x-default" href="[^"]+">/);
});

test('calc and cfg placeholders use the engine', async () => {
  const { outDir } = await fixtureSite();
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
  assert.ok(TAX_CONFIG[2027].provisionalKeys.length > 0, '2027 has provisional keys');
  assert.equal(span(en, 'calc-net-2027'), euro(res(2027).netAnnual, 'en') + ' (provisional)');
  assert.equal(span(en, 'cfg-za'), '€900');
  assert.ok(TAX_CONFIG[2027].provisionalKeys.includes('startersaftrek'));
  assert.equal(span(en, 'cfg-sa'), '€10 (provisional)');
  assert.equal(span(nl, 'cfg-sa'), euro(10, 'nl') + ' (voorlopig)');
  assert.equal(span(en, 'cfg-r1'), '35.75%');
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
  const gh = await fixtureSite();
  assert.ok(!fs.existsSync(path.join(gh.outDir, 'CNAME')), 'no CNAME for github.io');
  const root = tempRoot({ baseUrl: 'https://zzphelder.nl' });
  const outDir = tmp('dist');
  await build({ root, contentDir: path.join(ROOT, FIXTURES), outDir, now: NOW });
  assert.equal(read(outDir, 'CNAME').trim(), 'zzphelder.nl');
  const html = read(outDir, 'en/index.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/zzphelder\.nl\/en\/">/);
  assert.match(html, /src="\/js\/app\.js"/);
});

test('contact email omitted when empty, shown when set', async () => {
  const empty = await fixtureSite();
  assert.equal(SITE.contactEmail, '');
  assert.ok(empty.result.warnings.some(w => /contactEmail/.test(w)), 'warns about empty contactEmail');
  for (const file of htmlFiles(empty.outDir)) assert.ok(!read(empty.outDir, file).includes('mailto:'), `${file}: no contact`);

  const root = tempRoot({ contactEmail: 'ads@example.nl' });
  const outDir = tmp('dist');
  const { warnings } = await build({ root, contentDir: path.join(ROOT, FIXTURES), outDir, now: NOW });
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
  const allowed = ['baseUrl', 'siteName', 'contactEmail', 'nav', 'officialDomains', 'calculator'];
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
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (fs.readFileSync(full, 'utf8').toLowerCase().includes(needle)) hits.push(path.relative(ROOT, full));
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
  assert.ok(/<a [^>]*href="\/dutch-zzp-tax-calculator\/en\/"[^>]*>[^<]*calculator/i.test(en), 'calculator call-to-action');
  assert.match(en, new RegExp(`<a [^>]*id="langNL"[^>]*href="${BASE_PATH}/nl/gidsen/voorbeeld-gids/"`), 'language switch to the pair');
});
