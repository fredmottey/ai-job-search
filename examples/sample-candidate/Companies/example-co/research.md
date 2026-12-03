# Example Co: research (FICTIONAL)

<!-- FICTIONAL EXAMPLE. Example Co, its engineers and these sources are made up; the URLs point at
example.com. Real research cites real, company-voiced sources only. -->

## What the company does
Example Co runs a marketplace for independent shops. About 120 product engineers in 15 teams ship to
it many times a day; a Platform team of six owns CI, deploys and local development.

## Engineering at a glance
- Stack: Go and Python services on Kubernetes (GKE), GitHub Actions, Argo CD (S1).
- Ownership: each product team owns its services and is on call for them (S1).

## Pain points (company voice only)

### 1. CI waits are growing faster than the team
- **Who said it:** Priya Raman, Platform lead, on the Example Co engineering blog (S1, 2026-09).
- **Quote:** "Our median CI run went from 9 to 21 minutes in a year, and engineers told us in the
  developer survey that waiting on CI is their top frustration."
- **What's still open:** the post names test sharding as "next on our list".
- **Relevance to the role:** the posting's second bullet, "cut the time engineers spend waiting on CI".
- **Response from your role:** measure where the 21 minutes go, then shard and cache the slowest jobs.
- **Your related experience:** deploy pipeline merge-to-production from about 50 to about 15 minutes (master.md).

### 2. New services take two weeks to stand up
- **Who said it:** Priya Raman (S1); repeated in a conference talk by Sam Ortiz, staff engineer (S2, 2026-06).
- **Quote (S2):** "Standing up a new service still takes about two weeks of copy-paste."
- **Your related experience:** seeded local-stack CLI (master.md); no service-template ownership on record.

## Ranking for the case study
Pain point 1: closest to the posting, strongest overlap with Alex's deploy-pipeline result, most recent source.

## Sources
- S1: [Why CI got slower, and what we're doing about it](https://example.com/blog/ci-slower), Priya Raman, Example Co blog, 2026-09-14. Read: full.
- S2: [Paved roads at Example Co](https://example.com/talks/paved-roads), Sam Ortiz, PlatformCon, 2026-06. Read: takeaways.
