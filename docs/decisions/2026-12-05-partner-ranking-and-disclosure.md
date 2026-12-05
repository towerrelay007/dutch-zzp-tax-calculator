---
summary: partners.json drives every bank link; rank by user criteria, never payout; disclosure generated from paid partners
type: decision
status: accepted
date: 2026-12-05
decided-by: manager
---

## Context
Bank recommendations earn commission, which creates a pull to rank by payout and to word disclosures loosely. Dutch rules (Reclamecode, ACM) require clear disclosure naming the paying brands.

## Decision
- Every bank link comes from `partners.json` through markers; hand-typed bank links fail the build (source citations use `data-cite`).
- A link is paid only when its partner is active with a non-empty `url`. Paid links get `rel="sponsored"` and a disclosure line naming the paying brands; the Disclosure page lists them from the same data.
- Cards and tables sort by `priority`, which the owner sets by stated user criteria (cost, free plan, English app, features). The criteria appear on the page.
- An unconfirmed price shows "prices not confirmed" (`verified: false`).

## Why
Honest ranking and data-driven disclosure keep the site trustworthy and keep it within Dutch advertising rules. Hand-typed disclosure text drifted from reality during the build (it named five paid brands while no paid link existed).

## Rejected
- Hand-written disclosure text per page: drifts when partners change.
- Ordering by commission: misleading to readers and against the spec's anti-goals.

## Consequences
The owner changes partners only in `partners.json` and rebuilds; the tests check shape, not specific URLs, so owner edits do not break deployment.

## Links
- docs/research/2026-12-05-neobank-affiliates.md
