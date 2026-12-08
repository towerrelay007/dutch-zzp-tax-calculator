---
summary: Count visitors with cookieless Cloudflare Web Analytics; still no display ads, no cookies, contact email only
type: decision
status: accepted
date: 2026-12-09
decided-by: user
---

## Context
The 2026-12-05 decision allowed no tracking scripts. The owner then wanted visitor numbers from all sources, not only Google and Bing search data.

## Decision
Every page loads the Cloudflare Web Analytics beacon (JS snippet, manual install; the site is DNS-only on Cloudflare). No cookies, no display ads, no personal name on the site. The privacy page says what is counted. The rest of the 2026-12-05 decision stands.

## Why
The user: "yes add Cloudflare Web Analytics". It is free, sets no cookies and needs no consent banner.

## Rejected
Proxying the site through Cloudflare (server-side stats without a script): it can break GitHub Pages certificate renewal.

## Links
- docs/decisions/2026-12-05-affiliate-only-no-display-ads.md
