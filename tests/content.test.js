// Content contract checks for the production guide fragments.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TAX_CONFIG } from '../js/tax-engine.js';
import { build } from '../build.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'content');
const SITE = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8'));
const PARTNER_IDS = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'partners.json'), 'utf8'))
  .filter(partner => partner.active).map(partner => partner.id));
const LANGUAGES = ['en', 'nl'];
const REQUIRED_META = ['pairId', 'slug', 'type', 'title', 'description', 'h1'];
const BANNED = [
  "in today's fast-paced world", 'delve', 'navigate the complexities',
  'in de snel veranderende wereld van vandaag', "it's important to note", 'in conclusion',
  'tapestry', 'game-changer', 'unlock', 'dive into', 'duik in'
];

function fragments(lang) {
  const dir = path.join(CONTENT, lang);
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
    .map(entry => ({ file: path.join(dir, entry.name), source: fs.readFileSync(path.join(dir, entry.name), 'utf8') }));
}

function parseFragment(fragment) {
  const match = /^<!--meta\s+([\s\S]*?)\s+-->/.exec(fragment.source);
  assert.ok(match, `${fragment.file}: must start with a meta comment`);
  let meta;
  try {
    meta = JSON.parse(match[1]);
  } catch (error) {
    assert.fail(`${fragment.file}: invalid meta JSON: ${error.message}`);
  }
  return { meta, body: fragment.source.slice(match[0].length) };
}

function plainText(html) {
  return html.replace(/{{[\s\S]*?}}/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function hrefs(html) {
  return [...html.matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1/gi)].map(match => match[2]);
}

function assertOfficialUrlHasNoQuery(href, file) {
  let url;
  try {
    url = new URL(href);
  } catch {
    // Relative calculator links are checked separately below.
    return;
  }
  const isOfficial = SITE.officialDomains.some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
  assert.ok(!isOfficial || !url.search, `${file}: official link must not have a query string`);
}

const ENGINE_VALUES = Object.values(TAX_CONFIG).flatMap(config => Object.entries(config)
  .filter(([key, value]) => key !== 'year' && typeof value === 'number')
  .map(([key, value]) => ({ key, value })));

function escaped(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function numberFormats(value) {
  const digits = String(value);
  const [whole, fraction] = digits.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const dotted = grouped.replace(/,/g, '.');
  return [...new Set([digits, grouped, dotted])];
}

function engineValuePatterns() {
  const patterns = new Set();
  for (const { key, value } of ENGINE_VALUES) {
    if (/^r[1-3]$|Rate$/.test(key)) {
      const percentage = Number((value * 100).toFixed(4));
      const decimals = String(percentage).split('.')[1]?.length || 0;
      for (let places = decimals; places <= Math.max(2, decimals); places += 1) {
        const rendered = percentage.toFixed(places);
        patterns.add(`${escaped(rendered).replace('\\.', '[.,]')}\\s*%`);
      }
    } else {
      for (const formatted of numberFormats(value)) {
        patterns.add(`€\\s*${escaped(formatted)}\\b(?!\\d|[.,]\\d)`);
        if (formatted !== String(value)) {
          patterns.add(`(?<![\\d.,])${escaped(formatted)}\\b(?!\\d|[.,]\\d)`);
        }
      }
    }
  }
  return [...patterns].map(pattern => new RegExp(pattern, 'i'));
}

const ENGINE_VALUE_PATTERNS = engineValuePatterns();

function handTypedEngineValue(text) {
  const withoutPlaceholders = text.replace(/{{[\s\S]*?}}/g, ' ');
  return ENGINE_VALUE_PATTERNS.find(pattern => pattern.test(withoutPlaceholders));
}

test('no hand-typed engine values catches a rate fixture', () => {
  assert.ok(handTypedEngineValue('The MKB rate is 12,7%.'), 'fixture must be rejected');
});

test('no guide calls 2027 provisional (final 2027 figures)', () => {
  const outdatedStatus = /2027[^.]{0,80}(voorlopig|provisional|niet definitief|not final)|(voorlopig|provisional)[^.]{0,80}2027|not yet voted|has not voted|had not yet voted|awaits the Eerste Kamer|nog (niet )?(door|bij) de Eerste Kamer|Eerste Kamer[^.]{0,40}(nog|moet|still|has to)|tabel van 2026|2026 table|carried over from 2026|carries the 2026|remain provisional|zijn voorlopig/i;
  const assessmentTerms = /voorlopige aanslagen?|provisional tax assessment|provisional assessment/gi;

  for (const lang of LANGUAGES) {
    for (const fragment of fragments(lang)) {
      const { meta, body } = parseFragment(fragment);
      const metaText = [meta.title, meta.description, meta.h1, JSON.stringify(meta.faq || [])].join(' ');
      assert.doesNotMatch(metaText.replace(assessmentTerms, ''), outdatedStatus, `${fragment.file}: metadata calls 2027 provisional`);
      assert.doesNotMatch(body.replace(assessmentTerms, ''), outdatedStatus, `${fragment.file}: body calls 2027 provisional`);
    }
  }
});

test('official URL query-string check rejects a fixture', () => {
  const officialDomain = SITE.officialDomains[0];
  assert.throws(
    () => assertOfficialUrlHasNoQuery(`https://${officialDomain}/example?foo=bar`, 'fixture'),
    /official link must not have a query string/
  );
});

for (const lang of LANGUAGES) {
  test(`content fragments in ${lang} follow the content contract`, () => {
    const seenPairIds = new Set();
    for (const fragment of fragments(lang)) {
      const { meta, body } = parseFragment(fragment);
      for (const field of REQUIRED_META) assert.ok(meta[field], `${fragment.file}: meta.${field} is required`);
      assert.match(meta.pairId, /^[a-z0-9-]+$/, `${fragment.file}: pairId is invalid`);
      assert.equal(seenPairIds.has(meta.pairId), false, `${fragment.file}: duplicate pairId ${meta.pairId}`);
      seenPairIds.add(meta.pairId);

      const allText = `${JSON.stringify(meta)} ${body}`.toLowerCase();
      for (const phrase of BANNED) assert.equal(allText.includes(phrase), false, `${fragment.file}: banned phrase "${phrase}"`);
      assert.equal(handTypedEngineValue(`${JSON.stringify(meta)} ${body}`), undefined,
        `${fragment.file}: no hand-typed engine values`);
      for (const marker of body.matchAll(/<!--\s*partners:cards\s+ids="([^"]*)"\s*-->/g)) {
        for (const id of marker[1].split(',').filter(Boolean)) {
          assert.ok(PARTNER_IDS.has(id), `${fragment.file}: unknown active partner id ${JSON.stringify(id)}`);
        }
      }

      if (meta.type !== 'guide') continue;
      assert.ok(meta.lastChecked, `${fragment.file}: guide needs lastChecked`);
      assert.ok(plainText(body).split(/\s+/).filter(Boolean).length >= 700, `${fragment.file}: guide needs at least 700 words`);
      const links = hrefs(body);
      for (const href of links) {
        assertOfficialUrlHasNoQuery(href, fragment.file);
      }
      assert.ok(links.some(href => {
        try {
          const hostname = new URL(href).hostname;
          return SITE.officialDomains.some(domain => hostname === domain || hostname.endsWith(`.${domain}`));
        } catch {
          return false;
        }
      }), `${fragment.file}: guide needs an official source link`);
      const calculatorLinks = links.filter(href => href.startsWith(`{{base}}/${lang}/#`));
      assert.ok(calculatorLinks.length > 0, `${fragment.file}: guide needs a calculator link`);
      for (const href of calculatorLinks) {
        const hash = href.slice(href.indexOf('#') + 1);
        assert.ok(hash, `${fragment.file}: calculator link needs a non-empty hash`);
        const params = new URLSearchParams(hash);
        for (const key of ['year', 'aov', 'pension']) {
          assert.ok(params.get(key), `${fragment.file}: calculator link needs ${key}`);
        }
        const hourlyInputs = params.has('rate') && params.has('hours');
        const annualInputs = params.get('mode') === 'annual' && params.has('rev');
        assert.ok(hourlyInputs || annualInputs, `${fragment.file}: calculator link needs hourly inputs or annual revenue`);
      }
      assert.match(body, /{{(?:calc|cfg)\s+[^}]*year=2026\b[^}]*}}/, `${fragment.file}: guide needs a 2026 placeholder`);
      assert.match(body, /{{(?:calc|cfg)\s+[^}]*year=2027\b[^}]*}}/, `${fragment.file}: guide needs a 2027 placeholder`);
      assert.ok((body.match(/<p(?:\s[^>]*)?>/gi) || []).length >= 8, `${fragment.file}: guide needs at least eight paragraphs`);
    }
  });
}

test('net income, hourly rate and KVK guides lead to the Wet DBA guide', () => {
  for (const lang of LANGUAGES) {
    const metas = fragments(lang).map(parseFragment).map(({ meta }) => meta);
    for (const pairId of ['net-income', 'hourly-rate', 'start-zzp-kvk']) {
      const { related } = metas.find(meta => meta.pairId === pairId);
      assert.ok(related.includes('wet-dba'), `${lang} ${pairId}: related includes wet-dba`);
      // The page shows at most three related guides.
      assert.ok(related.length <= 3, `${lang} ${pairId}: at most 3 related`);
    }
  }
});

test('net income tables (AC-4)', () => {
  const expected = new Set();
  for (const rate of [40, 60, 80, 100]) {
    for (const year of [2026, 2027]) {
      expected.add(`${rate}:${year}:1400:1`);
      expected.add(`${rate}:${year}:1000:0`);
    }
  }

  for (const lang of LANGUAGES) {
    const fragment = fragments(lang).map(parseFragment).find(({ meta }) => meta.pairId === 'net-income-tables');
    assert.ok(fragment, `${lang}: net income tables guide exists`);
    const { meta, body } = fragment;
    const values = [...body.matchAll(/{{calc\s+([^}]*)}}/g)]
      .map(match => Object.fromEntries(match[1].trim().split(/\s+/).map(part => part.split('='))))
      .filter(args => args.field === 'netAnnual');
    const actual = new Set(values.map(args => `${args.rate}:${args.year}:${args.hours}:${args.uc}`));
    assert.deepEqual(actual, expected, `${lang}: net-income placeholders cover the required table cases`);
    assert.equal(values.length, 16, `${lang}: exactly 16 net-income placeholders`);
    for (const args of values) {
      for (const [key, value] of Object.entries({ exp: '6000', aov: '0', pension: '0', sa: '0' })) {
        assert.equal(args[key], value, `${lang}: ${key} is fixed for every table cell`);
      }
    }
    assert.equal(/€\s*\d/.test(plainText(body)), false, `${lang}: no hand-typed euro result`);
    assert.ok(meta.related.length >= 2, `${lang}: at least two related guides`);
  }
});

test('new guide pairs have at least two related guides', () => {
  for (const lang of LANGUAGES) {
    const metas = fragments(lang).map(parseFragment).map(({ meta }) => meta);
    for (const pairId of ['net-income-tables', 'zzp-alongside-job', 'zzp-meaning', 'zzp-after-aow']) {
      const meta = metas.find(candidate => candidate.pairId === pairId);
      assert.ok(meta, `${lang}: ${pairId} guide exists`);
      assert.ok(meta.related.length >= 2, `${lang} ${pairId}: at least two related guides`);
    }
  }
});

test('search-demand titles and sections (AC-12)', async () => {
  const byPair = lang => Object.fromEntries(fragments(lang).map(parseFragment).map(({ meta, body }) => [meta.pairId, { meta, body }]));
  const en = byPair('en');
  const nl = byPair('nl');
  const has = (text, phrase) => assert.match(text, new RegExp(escaped(phrase), 'i'));

  const outDir = fs.mkdtempSync(path.join(ROOT, '.site-test-'));
  try {
    await build({ root: ROOT, outDir });
    const calculator = fs.readFileSync(path.join(outDir, 'en/index.html'), 'utf8');
    const calculatorTitle = /<title>([^<]*)<\/title>/.exec(calculator)[1];
    const calculatorH1 = /<h1[^>]*>([^<]*)<\/h1>/.exec(calculator)[1];
    for (const phrase of ['Dutch tax calculator', 'self-employed', 'ZZP', '2025', '2026', '2027']) {
      has(calculatorTitle, phrase); has(calculatorH1, phrase);
    }
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }

  for (const [guide, phrase] of [['net-income', 'Hoeveel belasting'], ['btw-kor', 'btw-aangifte']]) {
    has(nl[guide].meta.title, phrase); has(nl[guide].meta.h1, phrase);
  }
  has(nl['net-income'].body, '<h2>Naast loondienst');
  for (const [meta, start] of [[en['net-income'].meta, 'How much tax'], [nl['net-income'].meta, 'Hoeveel belasting']]) {
    assert.ok(meta.description.startsWith(start), `description starts with "${start}"`);
    assert.ok(meta.description.length <= 160, `description is ${meta.description.length} characters`);
  }
  for (const [guide, phrase] of [['net-income', 'how much tax'], ['btw-kor', 'VAT return']]) {
    has(en[guide].meta.title, phrase); has(en[guide].meta.h1, phrase);
  }
  for (const lang of [en, nl]) {
    for (const guide of ['btw-kor']) assert.ok(hrefs(lang[guide].body).some(href => href.includes('belastingdienst.nl')), `${guide}: Belastingdienst link`);
    for (const guide of ['zelfstandigenaftrek', 'startersaftrek']) {
      has(lang[guide].meta.title, '2026'); has(lang[guide].meta.title, '2027');
      has(lang[guide].meta.h1, '2026'); has(lang[guide].meta.h1, '2027');
      assert.ok(lang[guide].meta.related.includes('changes-2027'), `${guide}: links changes-2027`);
    }
    assert.equal(lang['changes-2027'].meta.slug, lang === en ? 'zzp-changes-2027' : 'wat-verandert-er-in-2027');
    assert.equal(/<!--\s*partners:/i.test(lang['changes-2027'].body), false, '2027 guide has no partner marker');
    assert.ok(lang['net-income'].meta.related.includes('changes-2027'), 'net income links changes-2027');
    has(lang['business-bank'].body, lang === en ? '<h2>Is a business account required?' : '<h2>Is een zakelijke rekening verplicht?');
    for (const text of [lang['start-zzp-kvk'].meta.title, lang['start-zzp-kvk'].meta.h1]) {
      has(text, 'zzp');
      has(text, 'eenmanszaak');
    }
    const kvkBody = lang['start-zzp-kvk'].body;
    assert.match(kvkBody, /€\s*85[,.]15/, 'KvK guide states the current registration fee');
    has(kvkBody, lang === en ? 'as of 7 December 2026' : 'per 7 december 2026');
    assert.ok(hrefs(kvkBody).some(href => href.includes('kvk.nl/inschrijven/inschrijfvergoeding/')), 'KvK guide links the fee page');
  }
  has(nl['start-zzp-kvk'].meta.title, 'eenmanszaak');
  assert.equal(nl['start-zzp-kvk'].meta.h1, 'Eenmanszaak inschrijven bij de KVK als zzp’er');
  assert.equal(nl['net-income'].meta.slug, 'hoeveel-belasting-zzp');
  assert.equal(nl['btw-kor'].meta.slug, 'btw-aangifte-en-kor');
  assert.equal(nl['start-zzp-kvk'].meta.slug, 'eenmanszaak-inschrijven-kvk');
  assert.equal(en['net-income'].meta.slug, 'how-much-tax-zzp');
  assert.equal(en['btw-kor'].meta.slug, 'vat-return-and-kor');
  const expectedSlugs = {
    en: {
      'net-income': 'how-much-tax-zzp', 'btw-kor': 'vat-return-and-kor', 'zelfstandigenaftrek': 'self-employed-deduction',
      'startersaftrek': 'starter-deduction', 'changes-2027': 'zzp-changes-2027', 'mkb-winstvrijstelling': 'mkb-profit-exemption',
      zvw: 'zvw-contribution', 'hourly-rate': 'set-freelance-hourly-rate', 'voorlopige-aanslag': 'provisional-tax-assessment',
      'aov-pension': 'aov-and-pension', 'start-zzp-kvk': 'register-zzp-kvk', 'business-bank': 'business-bank-account',
      'wet-dba': 'wet-dba-false-self-employment', 'net-income-tables': 'net-income-per-hourly-rate', 'zzp-meaning': 'what-is-zzp',
      'zzp-after-aow': 'zzp-after-state-pension-age', 'zzp-alongside-job': 'zzp-alongside-employment'
    },
    nl: {
      'net-income': 'hoeveel-belasting-zzp', 'btw-kor': 'btw-aangifte-en-kor', 'zelfstandigenaftrek': 'zelfstandigenaftrek',
      startersaftrek: 'startersaftrek', 'changes-2027': 'wat-verandert-er-in-2027', 'mkb-winstvrijstelling': 'mkb-winstvrijstelling',
      zvw: 'zvw-bijdrage', 'hourly-rate': 'uurtarief-bepalen', 'voorlopige-aanslag': 'voorlopige-aanslag-zzp',
      'aov-pension': 'aov-en-pensioen', 'start-zzp-kvk': 'eenmanszaak-inschrijven-kvk', 'business-bank': 'zakelijke-rekening-zzp',
      'wet-dba': 'wet-dba-schijnzelfstandigheid', 'net-income-tables': 'netto-per-uurtarief-zzp', 'zzp-meaning': 'wat-is-een-zzper',
      'zzp-after-aow': 'zzp-na-aow-leeftijd', 'zzp-alongside-job': 'zzp-naast-loondienst'
    }
  };
  for (const [lang, guides] of [['en', en], ['nl', nl]]) {
    for (const [pairId, slug] of Object.entries(expectedSlugs[lang])) assert.equal(guides[pairId].meta.slug, slug, `${lang} ${pairId}: slug`);
  }
});

test('inline links to new guides (AC-5)', () => {
  const expectedPaths = {
    en: '/guides/zzp-after-state-pension-age/',
    nl: '/gidsen/zzp-na-aow-leeftijd/'
  };
  for (const lang of LANGUAGES) {
    const fragment = fragments(lang).map(parseFragment).find(({ meta }) => meta.pairId === 'aov-pension');
    assert.ok(fragment, `${lang}: aov-pension guide exists`);
    assert.ok(hrefs(fragment.body).some(href => href.endsWith(expectedPaths[lang])),
      `${lang}: aov-pension body links to the AOW-age guide`);

    const netIncome = fragments(lang).map(parseFragment).find(({ meta }) => meta.pairId === 'net-income');
    assert.ok(netIncome, `${lang}: net-income guide exists`);
    const expectedNetIncomePaths = lang === 'en'
      ? ['/guides/net-income-per-hourly-rate/', '/guides/zzp-alongside-employment/']
      : ['/gidsen/netto-per-uurtarief-zzp/', '/gidsen/zzp-naast-loondienst/'];
    for (const path of expectedNetIncomePaths) {
      assert.ok(hrefs(netIncome.body).some(href => href.endsWith(path)),
        `${lang}: net-income body links to ${path}`);
    }
  }
});

test('2027 guides explain bill status and concrete changes without build terminology', () => {
  for (const lang of LANGUAGES) {
    const source = fs.readFileSync(path.join(CONTENT, lang, 'zzp-2027.html'), 'utf8');
    const lower = source.toLowerCase();
    assert.equal(lower.includes('provisional 2027 setting'), false, `${lang}: no provisional-setting wording`);
    assert.equal(lower.includes('zelfstandigenaftrek setting'), false, `${lang}: no setting wording`);
    assert.match(source, /rijksoverheid\.nl\/themas\/belastingen-uitkeringen-en-toeslagen\/belastingplan/i,
      `${lang}: links the official Belastingplan status`);
    assert.match(source, lang === 'nl'
      ? /Belastingplan 2027.*aangenomen op 15 december 2026/i
      : /Eerste Kamer.*adopted.*Belastingplan 2027.*15 December 2026/i,
    `${lang}: states the adopted bill status`);
    for (const key of ['zelfstandigenaftrek', 'startersaftrek', 'mkbRate', 'b1Limit', 'b2Limit', 'r1', 'r2', 'r3', 'zvwRate', 'zvwCap']) {
      assert.match(source, new RegExp(`{{cfg year=2026 key=${key}}}`), `${lang}: 2026 ${key}`);
      assert.match(source, new RegExp(`{{cfg year=2027 key=${key}}}`), `${lang}: 2027 ${key}`);
    }
    assert.match(source, lang === 'nl' ? /meer tijd.*onderneming.*ander werk/i : /more time.*business.*other work/i,
      `${lang}: states the second hours-criterion condition`);
  }

  const nl = fs.readFileSync(path.join(CONTENT, 'nl', 'zzp-2027.html'), 'utf8');
  const en = fs.readFileSync(path.join(CONTENT, 'en', 'zzp-2027.html'), 'utf8');
  assert.equal(nl.includes('tweede, voorzichtiger scenario'), false);
  assert.equal(en.includes('Save the assumptions alongside the output'), false);
  assert.match(nl, /het 2027-scenario van Noor/i);

  for (const [lang, file] of [['en', 'starter-deduction.html'], ['nl', 'startersaftrek.html']]) {
    const source = fs.readFileSync(path.join(CONTENT, lang, file), 'utf8');
    assert.match(source, /rijksoverheid\.nl\/themas\/belastingen-uitkeringen-en-toeslagen\/belastingplan/i,
      `${lang}: startersaftrek 2027 claim has official source`);
  }
});

test('CTR meta targets (AC-1)', () => {
  const byPair = lang => Object.fromEntries(fragments(lang).map(parseFragment).map(({ meta }) => [meta.pairId, meta]));
  const targets = [
    ['nl', 'business-bank', ['zakelijke rekening', 'vergelijken'], ['vergelijk']],
    ['nl', 'zelfstandigenaftrek', ['zelfstandigenaftrek', '2026', '2027'], ['mkb-winstvrijstelling']],
    ['nl', 'startersaftrek', ['startersaftrek', '2026', '2027'], ['startersaftrek']],
    ['en', 'startersaftrek', ['startersaftrek', '2026', '2027'], ['startersaftrek']],
    ['nl', 'mkb-winstvrijstelling', ['mkb-winstvrijstelling', '2026', 'percentage'], ['per jaar']],
    ['en', 'mkb-winstvrijstelling', ['MKB', '2026', 'percentage'], ['per year']]
  ];
  const has = (text, phrase) => assert.match(text, new RegExp(escaped(phrase).replace(/'/g, "['’]"), 'i'));

  for (const [lang, pairId, titleWords, descriptionWords] of targets) {
    const meta = byPair(lang)[pairId];
    for (const word of titleWords) has(meta.title, word);
    for (const word of descriptionWords) has(meta.description, word);
    assert.ok(meta.title.length <= 60, `${lang} ${pairId}: title is ${meta.title.length} characters`);
    assert.ok(meta.description.length <= 160, `${lang} ${pairId}: description is ${meta.description.length} characters`);
  }

  const calculator = SITE.calculator.nl;
  for (const word of ['inkomstenbelasting', 'berekenen']) has(calculator.title, word);
  has(calculator.title, '2025–2027');
  has(calculator.description, 'berekenen');
  assert.ok(calculator.title.length <= 60, `NL calculator title is ${calculator.title.length} characters`);
  assert.ok(calculator.description.length <= 160, `NL calculator description is ${calculator.description.length} characters`);
});

test('mkb percentage table (AC-2)', () => {
  const expectedHeading = { nl: 'percentage per jaar', en: 'percentage per year' };

  for (const lang of LANGUAGES) {
    const fragment = fragments(lang).find(({ file }) => file.endsWith('mkb-winstvrijstelling.html'));
    const { meta, body } = parseFragment(fragment);
    const headingAndTable = new RegExp(`<h2[^>]*>[^<]*${expectedHeading[lang]}[^<]*<\\/h2>[\\s\\S]*?<table[^>]*>([\\s\\S]*?)<\\/table>`, 'i').exec(body);
    assert.ok(headingAndTable, `${lang}: percentage-per-year heading is followed by a table`);

    const table = headingAndTable[1];
    for (const year of [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027]) {
      assert.match(table, new RegExp(`<tr[^>]*>\\s*<t[dh][^>]*>\\s*${year}\\s*<\\/t[dh]>`, 'i'),
        `${lang}: table has a row starting with ${year}`);
    }
    for (const year of [2025, 2026, 2027]) {
      assert.match(table, new RegExp(`{{cfg year=${year} key=mkbRate}}`), `${lang}: ${year} uses the engine rate`);
    }
    assert.ok(hrefs(body).some(href => {
      try {
        const hostname = new URL(href).hostname;
        return SITE.officialDomains.some(domain => hostname === domain || hostname.endsWith(`.${domain}`));
      } catch {
        return false;
      }
    }), `${lang}: has an official source link`);
    assert.equal(meta.lastChecked, '2026-12-18', `${lang}: last checked date`);
  }
});

test('2027 guides state the adopted status and use distinct language outlines', () => {
  const nl = fs.readFileSync(path.join(CONTENT, 'nl', 'zzp-2027.html'), 'utf8');
  const en = fs.readFileSync(path.join(CONTENT, 'en', 'zzp-2027.html'), 'utf8');
  const nlMeta = parseFragment({ source: nl, file: 'nl/zzp-2027.html' }).meta;
  const enMeta = parseFragment({ source: en, file: 'en/zzp-2027.html' }).meta;

  for (const term of ['algemene heffingskorting', 'arbeidskorting', 'tariefsaanpassing']) {
    assert.match(nl, new RegExp(term, 'i'), `NL guide names ${term}`);
  }
  for (const term of ['general tax credit', 'employment tax credit', 'tariefsaanpassing']) {
    assert.match(en, new RegExp(term, 'i'), `EN guide names ${term}`);
  }
  assert.match(nl, /Belastingplan 2027.*aangenomen op 15 december 2026/i);
  assert.match(en, /Eerste Kamer.*adopted.*Belastingplan 2027.*15 December 2026/i);
  assert.match(enMeta.faq[0].a, /general tax credit.*employment tax credit.*tariefsaanpassing/i);

  const sections = ['What is final for 2027?', 'Worked case:', 'Check the qualifying conditions', 'Limits of this comparison'];
  let previous = -1;
  for (const section of sections) {
    const current = en.indexOf(section);
    assert.ok(current > previous, `EN section order contains ${section}`);
    previous = current;
  }
  assert.equal(en.includes('The gap between those two chains follows from the figures above, not from a different workload.'), false);
  assert.equal(nl.includes('Het verschil met 2026 volgt hier uit de aftrekposten, schijven, tarieven en Zvw-bedragen die hierboven naast elkaar staan.'), false);

  const calculatorDescription = SITE.calculator.en.description;
  for (const year of ['2025', '2026', '2027']) assert.match(calculatorDescription, new RegExp(year));
  assert.ok(calculatorDescription.length <= 160);
});

test('site is complete', async () => {
  const expectedGuides = [
    'net-income', 'zelfstandigenaftrek', 'mkb-winstvrijstelling', 'zvw',
    'startersaftrek', 'btw-kor', 'hourly-rate', 'voorlopige-aanslag',
    'aov-pension', 'zzp-after-aow', 'start-zzp-kvk', 'business-bank', 'wet-dba', 'changes-2027', 'net-income-tables', 'zzp-alongside-job', 'zzp-meaning'
  ].sort();
  const expectedPages = ['about', 'disclosure', 'privacy'];

  for (const lang of LANGUAGES) {
    const parsed = fragments(lang).map(parseFragment).map(({ meta }) => meta);
    assert.deepEqual(parsed.filter(meta => meta.type === 'guide').map(meta => meta.pairId).sort(), expectedGuides,
      `${lang} has exactly the required guides`);
    assert.deepEqual(parsed.filter(meta => meta.type === 'page').map(meta => meta.pairId).sort(), expectedPages,
      `${lang} has exactly the required pages`);
  }

  const outDir = fs.mkdtempSync(path.join(ROOT, '.site-test-'));
  try {
    await build({ root: ROOT, outDir });
    const sitemap = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
    const sitemapLocs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]).sort();
    const expectedSitemapLocs = [];
    for (const lang of LANGUAGES) {
      expectedSitemapLocs.push(`${SITE.baseUrl}/${lang}/`);
      expectedSitemapLocs.push(`${SITE.baseUrl}/${lang}/${lang === 'en' ? 'guides' : 'gidsen'}/`);
      const metas = fragments(lang).map(parseFragment).map(({ meta }) => meta);
      for (const type of ['guide', 'page']) {
        const slugs = metas.filter(meta => meta.type === type).map(meta => meta.slug).sort();
        const expectedPairIds = type === 'guide' ? expectedGuides : expectedPages;
        assert.equal(slugs.length, expectedPairIds.length, `${lang} has every ${type} sitemap slug`);
        for (const slug of slugs) {
          const pathPrefix = type === 'guide' ? (lang === 'en' ? 'guides' : 'gidsen') : '';
          const pathPart = pathPrefix ? `${pathPrefix}/${slug}` : slug;
          expectedSitemapLocs.push(`${SITE.baseUrl}/${lang}/${pathPart}/`);
        }
      }
    }
    assert.deepEqual(sitemapLocs, expectedSitemapLocs.sort(),
      'sitemap has the exact 34 guide, 6 page, 2 calculator and 2 index URLs');
    assert.equal(sitemapLocs.length, 44);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
