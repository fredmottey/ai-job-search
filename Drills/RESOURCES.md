# Resources

Links checked on 2026-11-24. ACM Queue and some Anthropic pages block automated checks; open them by hand. Replace or extend these with sources for your own field.

## Knowledge

- [Software Engineering at Google](https://abseil.io/resources/swe-book/html/toc.html): free online. The testing chapters (11 to 14), plus CI (23) and build systems (18). Use first for anything about test strategy at scale.
- [The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html), Ham Vocke: test layers with concrete examples.
- [Eradicating Non-Determinism in Tests](https://martinfowler.com/articles/nonDeterminism.html), Martin Fowler: causes of flaky tests and fixes.
- [Flaky Tests at Google and How We Mitigate Them](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html): flake rates at scale.
- [Test Double](https://martinfowler.com/bliki/TestDouble.html), Martin Fowler: the vocabulary.
- [Pact docs](https://docs.pact.io/) and [Consumer-Driven Contracts](https://martinfowler.com/articles/consumerDrivenContracts.html): contract testing.
- [Bazel: hermeticity](https://bazel.build/basics/hermeticity): hermetic builds and tests, caching.
- [pytest fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html) and [unittest.mock: where to patch](https://docs.python.org/3/library/unittest.mock.html#where-to-patch).
- [Playwright best practices](https://playwright.dev/docs/best-practices): locators and web-first assertions.
- [Your AI Product Needs Evals](https://hamel.dev/blog/posts/evals/), Hamel Husain: practical LLM evaluation.
- [DORA](https://dora.dev/): current metric definitions and research.
- [The SPACE of Developer Productivity](https://queue.acm.org/detail.cfm?id=3454124) and [DevEx: What Actually Drives Productivity](https://queue.acm.org/detail.cfm?id=3595878), ACM Queue (open by hand).
- [Feature Toggles](https://martinfowler.com/articles/feature-toggles.html), Pete Hodgson.
- [GitHub merge queue docs](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) and [CircleCI test splitting and parallelism](https://circleci.com/docs/parallelism-faster-jobs/).
- [Canarying releases](https://sre.google/workbook/canarying-releases/), Google SRE Workbook; [SRE book](https://sre.google/sre-book/table-of-contents/) for monitoring.
- [Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents), Anthropic (open by hand): MCP tool design.
- [Timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/), Amazon Builders' Library.
- [Designing robust and predictable APIs with idempotency](https://stripe.com/blog/idempotency), Stripe.
- [PostgreSQL transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html).
- [Kafka documentation](https://kafka.apache.org/documentation/): delivery semantics section.
- [Designing Data-Intensive Applications](https://dataintensive.net/), Martin Kleppmann: the backend core reference.

## Wisdom (communities)

Not chosen yet. Ask the user whether they want one before suggesting any (for example the Ministry of Testing community or a platform engineering community). Mock interviews with real people count here too.

## Gaps

- No vetted source yet for test sharding and test selection at scale beyond CircleCI's docs and the SWE at Google CI chapter.
- No vetted source yet for ephemeral preview environments.
