# Task 11 report

## Updated titles and H1s

| Page | Title | H1 |
| --- | --- | --- |
| EN calculator | Dutch tax calculator: self-employed ZZP (2025, 2026, 2027) | Dutch tax calculator: self-employed ZZP (2025, 2026, 2027) |
| EN KvK guide | ZZP eenmanszaak registration with KVK | How to register a ZZP eenmanszaak with KVK |
| NL KvK-gids | ZZP eenmanszaak inschrijven bij KVK | Als zzp’er een eenmanszaak inschrijven bij KVK |

All changed titles are unique and no longer than 60 characters.

## KvK inschrijfvergoeding

The one-off fee is €85.15 / € 85,15, as of 7 December 2026. Source: [KVK — Inschrijfvergoeding](https://www.kvk.nl/inschrijven/inschrijfvergoeding/). The official URL returned HTTP 200 on 7 December 2026.

The Dutch guide states this natively as: “De eenmalige inschrijfvergoeding is € 85,15 (KVK, per 7 december 2026).”

## Test output

Red phase:

```text
$ node --test tests/content.test.js tests/i18n.test.js
✖ search-demand titles and sections (AC-12)
AssertionError: expected /self-employed/i; actual title was
'Dutch tax calculator for ZZP: 2025, 2026 &amp; 2027'
```

Mutation check after implementation:

```text
$ node --test tests/content.test.js tests/i18n.test.js
✖ search-demand titles and sections (AC-12)
✖ t() falls back gracefully to English if translation key is missing in another language
```

This used a temporary replacement of `self-employed` in `TRANSLATIONS.en.appTitle`; the title was then restored.

Final verification:

```text
$ node build.js && npm test
warning: site.json contactEmail is empty: contact lines and blocks are left out
Built 38 pages into dist/
ℹ tests 105
ℹ pass 105
ℹ fail 0
ℹ duration_ms 828.318833
```
