---
summary: Site is a dependency-free Node build to static dist/ on free hosting; only the domain costs money
type: decision
status: accepted
date: 2026-12-05
decided-by: user
---

## Context
The ZZP calculator had to grow into a bilingual content site with SEO pages and affiliate cards. Options were a tiny custom build script, a static site generator (Eleventy/Astro), or hand-written HTML.

## Decision
`build.js` uses Node built-ins only and renders `content/`, `templates/`, `site.json` and `partners.json` into `dist/`. A GitHub Actions workflow deploys `dist/` to GitHub Pages. The output is plain static files and also works on Cloudflare Pages. No server, no database, no npm dependencies.

## Why
The user: "A, becuase it don't wan to have any extra cost raher than domain for it … it doesn't need to have any server and DB".

## Rejected
- Eleventy/Astro: npm dependencies and a framework for about 30 pages.
- Hand-written HTML: shared header, footer and bank cards would drift across about 50 files.

## Links
- docs/superpowers/specs/2026-12-05-zzp-content-site-affiliates-design.md
