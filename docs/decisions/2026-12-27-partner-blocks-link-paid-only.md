---
summary: Partner cards and table link only to partners with a paid link; unpaid partners are shown without a link
type: decision
status: accepted
date: 2026-12-27
decided-by: user
---

## Context
Only Wise has a paid link today. Qonto, bunq, Finom and Revolut were linked to their own homepages (`fallbackUrl`) without any payment.

## Decision
- Partner cards and the comparison table show a link only when `isPaid(p)` is true (non-empty `url` and `disclosureType` not `none`). Paid links are unchanged (`rel="sponsored noopener"`, label).
- An unpaid partner stays in the comparison: its table name is plain text and its card has no "Visit" line.
- `fallbackUrl` stays in `partners.json` and its validation: `partnerOfHref` still uses it to reject hand-typed partner links. Partner price pages are named as plain text, not linked (user, 2026-12-27); the `data-cite` mechanism stays in `build.js` for future citations.

## Why
The user asked: "remove/hide normal link and only keep affiliation links". Free links send traffic to partners that pay nothing.

## Rejected
- Hiding unpaid partners from the comparison: keeping them makes the comparison honest and complete.

## Links
- `build.js` `partnerLink`
- `partners.json`
- `docs/decisions/2026-12-05-partner-ranking-and-disclosure.md`
