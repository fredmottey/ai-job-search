---
name: Getting CI answers back to engineers sooner
tagline: A case study by Alex Example, for the Senior Platform Engineer role at Example Co
contact: Alex Example · alex@example.com · linkedin.com/in/alex-example · December 2026
output: ../examples/sample-candidate/Companies/example-co/Alex_Example_ExampleCo_Case_Study.pdf
max_pages: 1
class: case-study
---
<!-- FICTIONAL EXAMPLE, built on examples/sample-candidate/Companies/example-co/research.md. -->

## Overview
While applying for this position, I was curious about the pain points Example Co's engineers run into, and I wanted to share some high-level thoughts, from my limited outsider's standpoint, on where I'd start.
With 120 engineers shipping many times a day, every minute of CI is paid many times over, and it slows down how fast a fix reaches the shops that depend on the marketplace. Priya Raman has noted that "our median CI run went from 9 to 21 minutes in a year," and that waiting on CI is engineers' top frustration in the developer survey.
I spent the last three years building the deploy pipeline 40 engineers at Acme Logistics ship through, and this is the kind of problem I enjoy most. Here's how I'd approach it.

## Shortening the wait between push and a trustworthy answer
#### Why it matters now
Priya's post ([Why CI got slower](https://example.com/blog/ci-slower), September 2026) ties the growth to more teams and more tests landing in one shared workflow, and names test sharding as next on the list. As a rough illustration only: if CI waits cost each of 120 engineers just 20 minutes a day, that's about 40 engineer-hours a day, roughly five full-time engineers.

#### Where I'd start
- **See where the 21 minutes go.**
  - If it isn't already in place, export per-job and per-step timings from GitHub Actions into the same Grafana the teams already use, so the slowest jobs are obvious to everyone.
- **Shard and cache the slowest jobs first.**
  - Split the longest test jobs by recorded timings, and cache dependencies keyed on lockfiles. Trial each change on one team's repo before rolling it out.
- **Telemetry.**
  - Track median and p90 time from push to first result, per team, plus cache hit rate.
- **Measure and iterate.**
  - Review the numbers with Priya's team every two weeks and pick the next bottleneck from the data, not from guesses.

## Where my experience matters
At Acme Logistics I built the deploy pipeline on GitHub Actions and Argo CD that 40 engineers ship through, and median merge-to-production time went from about 50 minutes to about 15. I also wrote a CLI that starts a seeded local stack, so new hires merge their first pull request in week one instead of week three. Example Co works at about three times Acme's engineering headcount, and I'm excited to bring these lessons to a bigger challenge.

## Sources
- [Why CI got slower, and what we're doing about it](https://example.com/blog/ci-slower), Priya Raman, Example Co blog, 14 September 2026 (fictional)
