# 🇳🇱 Dutch ZZP & Freelance Tax Calculator (2025–2027)

A clean, responsive net income and Dutch tax calculator for Dutch sole proprietors (*ZZP'ers* and *eenmanszaken*), published as a small bilingual (English and Dutch) static site.

**Live Calculator:** [https://zzphelder.nl/](https://zzphelder.nl/)

---

## ✨ Features

- **Bilingual Interface (English 🇬🇧 & Dutch 🇳🇱):** Seamless one-click switching between English and official Dutch fiscal terminology, with language preferences saved to `localStorage` and URL hash.
- **Period View:** Switch between **Year**, **Quarter**, **Month**, **Week**, **Day**, and **Hour** breakdowns for instant financial clarity.
- **Tax Years 2025, 2026 & 2027:** Toggle between the tax years. The default is 2026 until 1 May 2027, then 2027. Some 2027 figures are provisional and the calculator says so.
- **Dual Input Modes:** Calculate based on **Hourly Rate + Billable Hours** or direct **Annual Turnover**.
- **Accurate Dutch Tax Model:**
  - **Zelfstandigenaftrek:** €900 (2027) / €1,200 (2026) / €2,470 (2025) under the urencriterium (≥ 1,225 hours).
  - **Startersaftrek:** Optional starter deduction (€2,123 in 2025 and 2026, €10 in 2027) for your first 3 years.
  - **MKB-Winstvrijstelling:** 12.70% profit exemption for small businesses.
  - **Zvw Healthcare Contribution:** 5.02% (2027, capped at €82,543) / 4.85% (2026, capped at €79,409) / 5.26% (2025, capped at €75,864), over taxable business profit.
  - **Tariefsaanpassing:** the benefit of zelfstandigenaftrek, startersaftrek and MKB-winstvrijstelling in the top bracket is limited to the bracket-2 rate (38.02% in 2027, 37.56% in 2026, 37.48% in 2025).
  - **Box 1 Income Tax:** Official 3-bracket system with statutory rates.
  - **Heffingskortingen:** Phased Algemene Heffingskorting (General Tax Credit) and Arbeidskorting (Labor Tax Credit).
- **Personal Deductions:** AOV (disability insurance) premiums and Pension/Lijfrente (jaarruimte/reserveringsruimte) are deducted from Box 1 income as uitgaven voor inkomensvoorzieningen. They are not business costs and do not lower the Zvw base.
- **Revenue Distribution Visualization:** Color-coded distribution bar displaying your revenue breakdown (Net income, Tax/Zvw, Pension & AOV, Expenses).
- **URL Bookmark & Share:** Inputs automatically synchronize with the URL hash for easy sharing and saving.
- **Zero-Dependency Build:** Pure HTML5, modern vanilla JavaScript (ES modules), and a precompiled Tailwind CSS stylesheet. A small `build.js` (Node built-ins only, no npm install) writes the static site into `dist/`.

---

## 🧮 Dutch ZZP Tax Comparison (2025–2027)

| Parameter | 2025 Rules | 2026 Rules | 2027 Rules |
| :--- | :--- | :--- | :--- |
| **Zelfstandigenaftrek** | €2,470 (≥ 1,225 hrs) | €1,200 (≥ 1,225 hrs) | €900 (≥ 1,225 hrs) |
| **Startersaftrek** | €2,123 | €2,123 | €10 \* |
| **MKB-Winstvrijstelling** | 12.70% | 12.70% | 12.70% |
| **Zvw Rate (Freelancers)** | 5.26% (max base €75,864) | 4.85% (max base €79,409) | 5.02% (max base €82,543) |
| **Box 1 Bracket 1** | €0 – €38,441 @ 35.82% | €0 – €38,883 @ 35.75% | €0 – €39,337 @ 35.84% \* |
| **Box 1 Bracket 2** | €38,441 – €76,817 @ 37.48% | €38,883 – €78,426 @ 37.56% | €39,337 – €80,819 @ 38.02% \* |
| **Box 1 Bracket 3** | Above €76,817 @ 49.50% | Above €78,426 @ 49.50% | Above €80,819 @ 49.50% \* |
| **General Tax Credit (AHK)** | Max €3,068, phase-out 6.337% above €28,406 | Max €3,115, phase-out 6.398% above €29,736 | Max €3,164, phase-out 6.340% above €30,910 \* |
| **Arbeidskorting (max)** | €5,599 at €43,071; €0 from €129,078 | €5,685 at €45,592; €0 from €132,920 | Not published yet: 2026 table used \* |
| **Tariefsaanpassing** | 12.02% (deductions capped at 37.48%) | 11.94% (deductions capped at 37.56%) | 11.48% (deductions capped at 38.02%) \* |

\* Provisional (checked 2026-12-05): the Eerste Kamer has not yet voted on the Belastingplan 2027, or the final figure is not published. The 2027 phase-out percentage is derived from the amended maximum, threshold and top-bracket start; it is not yet published.

Sources: Belastingdienst, Belastingplan 2027 (Kamerstukken 37022) and Staatscourant (checked 2026-12-05). Each value has its source URL in `js/tax-engine.js`.

---

## 🤝 Partners

`partners.json` drives every bank card and comparison table. Fragments place them with markers:

```html
<!-- partners:cards ids="bunq,finom" -->
<!-- partners:table -->
<!-- partners:disclosure -->
```

`partners:disclosure` is for the disclosure pages: it names the active partners that have a paid link now, or says that there are none.

### Ranking criteria
Partners are ordered by `priority` (lowest first, each number used once). We set it by what matters to the reader, **never by what a bank pays**:

1. **Cost:** the monthly fee of the cheapest plan, one-time fees you cannot avoid, then payment fees for our reference use: about 10 transfers and more than €2,500 sent out per month (a freelancer who pays themselves). Example at 10 transfers and €5,000 sent: Qonto €1.00 (excl. VAT), bunq €1.30, Finom €7.50.
2. **Free plan:** an account you can use with no fee at all.
3. **English app:** the app is available in English.
4. **Features for a ZZP'er:** accounts, IBAN, cards, included payments, invoicing, deposit protection and whether an eenmanszaak is clearly accepted.

The current order and the data are in `partners.json`.

Every page with cards or a table shows these criteria, with the reference use, before the first block. A partner whose position depends on that use gets a `rankingNote`, which the page adds to the criteria (for example: Finom is free below €2,500 sent per month). The criteria text itself is in `build.js` (`UI.en.criteria`, `UI.nl.criteria`): keep it equal to this section.

### Fields
- `url`: your approved affiliate or referral link. Empty until a program approves you.
- `fallbackUrl`: the provider's public business page, used while `url` is empty.
- `disclosureType`: `affiliate`, `referral` or `none` (`none` always uses `fallbackUrl`).
- `active`: `false` hides the partner everywhere.
- `verified`: `true` only if you read the data on the provider's own page. With `false`, the card and the table row show "Prices not confirmed — check the bank's website" instead of the check date.
- `priority`: the position in the ranking; lowest first, each number once.
- `rankingNote` (optional, `en` and `nl`): a sentence added to the on-page criteria note when the partner is shown.
- `monthlyFeeFrom` (euros), `freePlan`, `englishApp`, `features` and `bestFor` (both `en` and `nl`).
- `sourceUrl`, `checkedAt`: where and when you checked the data. Update both when you change a value, and set `verified`.

A link built from `url` gets `rel="sponsored noopener"`, a visible label, and its page gets one disclosure line that names the paid brands. To add a link: paste it into `url` and rebuild.

Do not type bank links into fragments: the build fails on a link to a partner's site, because it would not follow `partners.json`. Use a marker. The exception is a citation of a source:

```html
<a data-cite href="https://www.bunq.com/nl-nl/documents/pricing-sheet">bunq pricing sheet</a>
```

A citation always renders with `rel="noopener"` and is never sponsored. It cannot point to a partner's affiliate `url`.

Any HTML comment that starts with `partner` but is not one of the three markers fails the build.

---

## 🚀 Local Development & Testing

The site is built by `build.js` with Node's built-in modules only (no `npm install`).

### Project layout
- `site.json`: base URL, site names, contact email, calculator title/description, navigation.
- `templates/`: `layout.html` (shared head, header, footer), `calculator.html` (calculator body), `redirect.html` (root page).
- `partners.json`: bank partners and their affiliate links (see [Partners](#-partners)).
- `content/en/*.html`, `content/nl/*.html`: guide and page fragments. Each starts with `<!--meta {JSON} -->` (see the comment at the top of `build.js`).
- `js/`: calculator code (tax engine, translations, app).
- `css/site.css`: the compiled stylesheet. Generated, but committed: the build only copies it.
- `img/og.png`: the social share image (1200×630), committed like `css/site.css`.
- `design/`: sources for generated files (`site.tailwind.css`, `og.svg`).

The build also makes a guides index per language (`/en/guides/`, `/nl/gidsen/`) and the guide links below the calculator from the guide fragments. The order and the key guides are `GUIDE_ORDER` and `KEY_GUIDES` in `build.js`.

### Build and run locally
```bash
npm run build            # writes dist/
```
All internal links start with the path of `site.json` `baseUrl`. The base path is now the domain root (`https://zzphelder.nl`), so the path is empty. To preview, serve `dist/` at the server root:
```bash
cd dist && python3 -m http.server 8080
```
Then open `http://localhost:8080/en/`.

### Stylesheet
`css/site.css` is compiled from `design/site.tailwind.css` with the Tailwind CLI, pinned to 4.1.18. Re-run it after adding new classes in `templates/`, `content/`, `js/` or `build.js`, and commit the result:
```bash
npm run css              # needs network access the first time (npx downloads the CLI); macOS or Linux shell
```
`npm test` fails when a class on a page is missing from `css/site.css`. A class that is not a Tailwind utility goes in `CUSTOM_CLASSES` in `tests/build.test.js`.

### Share image
`img/og.png` is rendered from `design/og.svg` with the macOS `sips` tool. After a change to the SVG, run this, check the image and commit it (keep it under 150 KB):
```bash
sips -s format png design/og.svg --out img/og.png
```

### Deploy
`.github/workflows/deploy.yml` runs the tests, builds `dist/` and deploys it to GitHub Pages on every push to `main`. In the repository settings, set Pages → Source to "GitHub Actions". For a custom domain, change `baseUrl` in `site.json`: the build then writes the `CNAME` file.

### Search engines
Crawlers read `robots.txt` only at the root of a host. While the site lives on a `github.io` subpath (no custom domain), the `Sitemap:` line in `dist/robots.txt` therefore has no effect: submit the sitemap URL (`<baseUrl>/sitemap.xml`, the file `dist/sitemap.xml`) yourself in [Google Search Console](https://search.google.com/search-console). `robots.txt` works once the custom domain is set.

### Run Automated Tests
Unit tests use the native Node.js test runner to verify calculation accuracy against official Dutch tax rules:
```bash
npm test
# or:
node --test tests/*.test.js
```

---

## 📄 License

MIT © [towerrelay007](https://github.com/towerrelay007)
