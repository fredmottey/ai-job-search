# Source index

One list of every source found across all company research, so later sessions reuse what's here
instead of searching and fetching again. Check this file before any web search. Add each new source
with the next S-ID, and cite S-IDs in `research.md`.

- **Type:** `company-voice` (blog, talk, podcast, employee post, official company publication; the only
  type allowed as a pain point), `research` (papers and studies, reusable for any company), `industry`
  (articles not by the company), `posting`, `news`.
- **Read:** how much was actually read. `full` (whole page), `takeaways` (published summary or show
  notes, no transcript), `snippet` (search result only), `blocked` (fetch failed). Quote only from
  `full` and `takeaways`, and say which.
- Dates are publication dates where known; "accessed" dates otherwise.

This is the example index shipped with the fork: the industry research rows below are reusable for
any company (their "Used in" column is cleared). Copy this file to `Companies/_sources.md` on first use;
that copy is gitignored.

## Industry research (reusable for any company)

| ID | Title | Who | Venue | Date | Read | Key points | URL | Used in |
|---|---|---|---|---|---|---|---|---|
| S100 | Predictive Test Selection | Machalica et al., Meta | ICSE-SEIP | 2019 | full (abstract, checked 2026-11-17) | Abstract: "over 95% of individual test failures and over 99.9% of faulty changes are still reported back to developers"; "reduces the total infrastructure cost of testing code changes by a factor of two" (say "still reported", not "caught"; "a third of tests" is NOT in the abstract). Older note: Catches over 95% of individual test failures and over 99.9% of faulty changes; Meta blog: running about a third of tests; halves test infrastructure cost | https://arxiv.org/abs/1810.05286 | |
| S101 | Automated Unit Test Improvement using LLMs at Meta (TestGen-LLM) | Alshahwan et al., Meta | FSE | 2024 | snippet | On Instagram Reels and Stories: 75% of tests built, 57% passed reliably, 25% added coverage; 73% of recommendations accepted by engineers. Filters out tests that fail any of those checks. | https://arxiv.org/abs/2402.09171 | |
| S102 | DevEx: What Actually Drives Productivity | Noda, Storey, Forsgren, Greiler | ACM Queue | 2023 | snippet | Three core dimensions: feedback loops, cognitive load, flow state. Recommends speeding up build and test, environment setup, and hand-offs. | https://queue.acm.org/detail.cfm?id=3595878 | |
| S103 | As AI helps us write more code, who's catching the bugs | LeadDev | LeadDev | 2026 | snippet | Industry view: verification (review, testing, governance) is the new bottleneck as AI speeds up code generation | https://leaddev.com/ai/as-ai-helps-us-write-more-code-whos-catching-the-bugs | |
| S104 | AI code review pipelines | The New Stack | The New Stack | 2026 | snippet | Same theme as S103 | https://thenewstack.io/ai-code-review-pipelines/ | |
| S105 | Flaky Tests at Google and How We Mitigate Them | John Micco, Google | Google Testing Blog | 2016-05 | snippet | About 1.5% of all test runs flaky; almost 16% of tests have some flakiness (two different measures; don't swap them) | https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html | |
| S106 | Reducing flaky builds by 18x | Jordan Raine, GitHub | GitHub Blog | 2020-12-16 | full (checked 2026-11-17) | Verified: flaky builds went from about 1 in 11 commits (9%) to under 0.5% (1 in 200), "an 18x improvement"; new detection auto-identifies 90% of flaky failures vs 25% before. 18x fewer flaky builds with automated detection in CI; earlier approaches identified only 25% of flaky failures. | https://github.blog/engineering/infrastructure/reducing-flaky-builds-by-18x/ | |
| S107 | Taming Test Flakiness: How We Built a Scalable Tool to Detect and Manage Flaky Tests | Atlassian Engineering | Atlassian blog | 2025-12-08 | full (key lines checked) | Flaky tests up to 21% of master build failures in Jira Frontend repo; ~15% of Jira backend repo failures; reruns "waste over 150,000 hours of developer time each year" (one repo). Cites Microsoft Research: 13% of failures flaky. | https://www.atlassian.com/blog/atlassian-engineering/taming-test-flakiness-how-we-built-a-scalable-tool-to-detect-and-manage-flaky-tests | |
| S108 | Handling flaky tests at scale: auto detection and suppression | Slack Engineering | Slack Engineering blog | unknown | snippet | Automated flaky test suppression dropped test job failures from 57% to under 5%; mobile: 120+ developers, 550+ PRs a week. Bug0's "56.76% to 3.85%, 553 hours" figures unverified. | https://slack.engineering/handling-flaky-tests-at-scale-auto-detection-suppression | |
| S109 | τ-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains | Yao, Shinn, Razavi, Narasimhan (Sierra) | ICLR 2025 | 2024 | full (abstract, checked 2026-11-17) | Abstract: agents "(like gpt-4o) succeed on <50% of the tasks" and "are quite inconsistent (pass^8 <25% in retail)". The 61% pass^1 figure is NOT in the abstract; don't use it. Defines pass^k (all k trials succeed). GPT-4o: pass^1 about 61% retail, about 35% airline; pass^8 below 25% on retail. One passing run says little about an agent's reliability. | https://arxiv.org/abs/2406.12045 | |
| S110 | AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents | Debenedetti et al. (ETH Zurich, Invariant Labs) | NeurIPS 2024 Datasets and Benchmarks | 2024 | snippet | 97 realistic tasks and 629 security test cases; extensible with new tasks, attacks, defenses; each attack pairs an attacker goal with an injection point; secondary attack detector cut attack success to 8% (v1). Third-party review: under 25% attack success vs best agents (unverified). | https://arxiv.org/abs/2406.13352 | |
| S153 | Announcing the 2024 DORA report | Nathen Harvey, Derek DeBellis (Google) | Google Cloud blog | 2024-10-22 | full (checked 2026-11-17) | "As AI adoption increased, it was accompanied by an estimated decrease in delivery throughput by 1.5%, and an estimated reduction in delivery stability by 7.2%." Separately, a 25% increase in AI adoption is associated with better documentation, code quality, and code review speed (don't attach "25%" to the stability figure) | https://cloud.google.com/blog/products/devops-sre/announcing-the-2024-dora-report | |

## <Company name>

| ID | Title | Who | Venue | Date | Type | Read | Key points | URL | Used in |
|---|---|---|---|---|---|---|---|---|---|

## Dead ends

| Query or URL | Date | What happened |
|---|---|---|
