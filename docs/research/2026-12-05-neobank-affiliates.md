# Neobank affiliate programs for a Dutch ZZP site — research

Checked: 2026-12-05. Web research only. **All CPA (commission per sign-up) amounts are unverified third-party figures.** The real rates appear only inside each network after approval. Do not project revenue from them.

## Programs

| Brand | Program / network | Payout (source) | Conversion | NL traffic | Publisher rules | Customer referral |
|---|---|---|---|---|---|---|
| Revolut Business | Impact (affiliates@revolut.com) | "Up to £500" per business (uppromote.com, third-party, undated) | Business onboarded **and first monthly fee paid** | EU-wide; confirm in Impact | Terms page returned 403 | Invite-only, max 5 referrals (revolut.com/nl-NL/legal/businessreferralspromo) |
| Finom | Impact "Finom Netherlands" since 2023-10-11 (affilitizer.com/programs/getfinom.nl); also Indoleads; accountant partner program finom.co/nl-nl/partnership | Unknown | CPA, 60-day hold (Indoleads) | Yes | Not published | 2024 NL promo (€100) expired 2024-12-15 |
| bunq | financeAds (financeads.com/programs/bunqnl) | "Up to €60 per sale" (search snippet, unverified) | "Sale", not defined | Yes | No bidding on the brand name; 30-day cookie | "Invite a business, up to €50" (help.bunq.com) |
| Qonto | Direct: affiliate@qonto.eu (qonto.com/en/affiliate) | Not published officially; third-party €15 vs €90+€20, these conflict | Account opened + bonus when the business check (KYB) passes | **Not stated** (pages cover FR/DE/ES/IT): ask first | No brand bidding, no cashback sites, no promo codes, no display/email without approval | €150 referrer / €100 referee (qonto.com/en-nl/referral) |
| Wise Business | Partnerize (partnerwise@wise.com) | £50 per business (third-party) | New paying customer with a cross-currency transfer | Yes | Approval within 30 days; paid by the 7th of the month | — |
| N26 Business | Individual offer (affiliate@n26.com) | Unknown | Per acquired user | Business Go lists NL | — | — |
| Knab | Daisycon: **closed** | — | — | — | — | — |
| Mollie | Agency partners only; a payment provider, not a bank account. Poor fit. | — | — | — | — | — |

No programs found for ASN or Triodos.

## Ranking for a small bilingual site

1. **Revolut Business**: highest reported CPA, suits expats, Impact is easy to join. Risk: you are paid only after the customer pays a plan fee.
2. **Finom**: has an NL-specific program, a free Solo plan, and targets Dutch freelancers.
3. **bunq**: popular with Dutch ZZP'ers, has an NL program on financeAds.
4. **Qonto**: good payout, but whether it accepts NL traffic is unclear and its rules are strict.
5. **Wise Business**: a useful extra for expats, with a lower and conditional payout.

How we ranked: the CPA × the chance a ZZP reader converts × whether the program is open to NL traffic. **The site's comparison page must rank by user criteria, not by payout** (see the spec's anti-goals).

## Legal points (not legal advice)

- **Disclosure:** The Reclamecode and ACM *Leidraad Bescherming online consument* (May 2024) count an affiliate link as advertising. Say plainly that you earn money and from which brand. Put a clear disclosure next to each link and comparison table.
- **AFM:** Under the AFM's 2014 reading of "bemiddelen", plain links plus neutral information are low risk. Do not give personal advice, collect applications, or prefill forms.
- **Cookies:** A plain affiliate link sets no cookie on our site. Display ads or our own tracking pixels would need a consent banner (Telecommunicatiewet art. 11.7a).
- **Tax:** Affiliate income is taxable in Box 1, as profit from a business (winst uit onderneming) or income from other work (resultaat overige werkzaamheden). VAT (btw) may also apply.

## Owner sign-up checklist

1. Choose and register the domain, then set `site.json.baseUrl`. Networks review a live site with real content, so apply after launch.
2. Put a contact email or address and a disclosure page on the live site.
3. Have your payout details ready: IBAN, name or business, and KvK/VAT number if you have them. Networks usually ask for these.
4. Apply: Impact (Revolut Business, Finom), financeAds (bunq), affiliate@qonto.eu (ask about NL), Partnerize (Wise).
5. Get each program's NL terms in writing: payout, conversion definition, banned traffic and brand-bidding rules.
6. Paste each approved tracking link into `partners.json` as `url`, then rebuild.
7. Record affiliate income for your tax return.

## Domain shortlist (whois signal on 2026-12-05; confirm at a registrar)

| Name | .nl | .com |
|---|---|---|
| zzphelder | free | free |
| zzpsom | free | free |
| zzpdeel | free | free |
| netzzp | free | free |
| freelancenetto | free | free |
| dutchnetto | free | free |
| zelfreken | free | free |
| zzpnetto | taken | free |
| zzpmeter | taken | free |

These were taken: rekenzzp.nl, nettozzp.nl, zzpreken.nl, zzpcalc.nl/.com, zzpkompas.nl/.com, zzpklaar.nl.

- **.nl** needs no Dutch residency (SIDN General Terms art. 1.1). It costs about €4–5 for the first year and about €6–10 a year to renew, excluding VAT.
- Manager's pick: **zzphelder.nl** ("helder" = clear; easy to say in both languages). Taking the .com as well is optional.
