---
summary: A tax year's figures go final only when Belastingdienst publishes them; the provisional mechanism stays for later years
type: decision
status: accepted
date: 2026-12-19
decided-by: manager
---

## Context
The 2027 figures were marked provisional until the Eerste Kamer adopted the Belastingplan 2027 on 2026-12-15 and the Belastingdienst published the 2027 tables. With every 2027 key final, the provisional machinery (provisionalKeys, the "(voorlopig)" build suffix, the calculator note) had no live use.

## Decision
A key leaves `provisionalKeys` only when a primary source (Belastingdienst table or the adopted law) gives its value. The provisional machinery stays, with year-neutral UI text, and its tests mark a key provisional inside the test instead of relying on the real config.

## Why
2028 figures will appear in the same way next autumn. Rebuilding the marking later would cost more than keeping it, and tests tied to the real config would break every time a year goes final.

## Rejected
Deleting the provisional mechanism once 2027 went final.

## Links
- docs/superpowers/specs/2026-12-18-final-2027-figures-design.md
