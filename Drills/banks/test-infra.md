# Best Test Infrastructure and Test Engineering Interview Questions

Modeled on Boris Cherny's "Best Frontend Interview Questions": practical questions people actually get asked, not trivia. Answer out loud first, in your own words, before opening a rubric. Concepts are explained with no code. Coding is implemented with tests. Debugging is "explain why, give two fixes, rewrite one". System design is "talk me through it" with follow-ups.

Card format (parsed by `.claude/skills/drill/drill.py`): `### ID · title`, then `Q:` (shown), `Follow-ups:`, `Rubric:`, `Story:`, `Source:` (hidden until grading).

## Concepts

### TI-C01 · Flaky tests
Q: What is a flaky test? What are the most common causes, and how do you tell a flaky test apart from a real intermittent bug in the product?

Follow-ups: Should a flaky test block a merge? Who owns fixing it?

Rubric:
- Definition: same code, same config, different outcome across runs.
- Causes: async waits and timing, order dependence and shared state, test data collisions under parallelism, real network or third-party calls, time, timezone and randomness, resource contention, CI infrastructure (runner OOM, noisy neighbors).
- Telling them apart: rerun on the same commit, check whether failures cluster by test or by runner or time of day, read logs and traces at failure time, ask whether the race could happen in production.
- A flaky test can be a real race in the product; "just retry" can hide a real bug.
- Process: track flake rate per test, quarantine with an owner and a deadline, never delete silently.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html , https://martinfowler.com/articles/nonDeterminism.html

### TI-C02 · Choosing the test layer
Q: Test pyramid, testing trophy, honeycomb: what do they disagree about, and how do you actually decide which layer a given test belongs in?

Follow-ups: When is an E2E test the right call? What do you do with a suite that is "ice-cream cone" shaped?

Rubric:
- Trade-off is cost, speed and failure localization versus fidelity.
- Rule: catch each bug at the lowest layer that can catch it.
- Service boundaries: contract tests replace many slow cross-service E2E tests.
- E2E only for a handful of critical user journeys.
- The shape is an outcome of good choices, not a target; for microservices the integration layer grows (honeycomb).
- Fixing an inverted suite: map E2E tests to the risk they cover, push coverage down, delete duplicates, keep journeys.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://martinfowler.com/articles/practical-test-pyramid.html

### TI-C03 · Test doubles
Q: Explain dummy, stub, fake, spy and mock. When does mocking make a test suite worse?

Follow-ups: What does "don't mock what you don't own" mean? How do you keep mocks honest?

Rubric:
- Stub returns canned answers (state); mock verifies interactions (behavior); fake is a working lightweight implementation (in-memory DB); spy records calls; dummy fills a parameter.
- Over-mocking couples tests to implementation, breaks on refactors, gives false confidence.
- Prefer fakes for things you own; wrap third-party APIs in your own adapter and mock the adapter.
- Keep mocks honest with contract tests or by running the same test suite against fake and real implementation.

Source: https://martinfowler.com/bliki/TestDouble.html

### TI-C04 · Consumer-driven contract testing
Q: Walk me through how Pact works end to end, from the consumer's test to deploying the provider. What does contract testing not catch?

Follow-ups: What are provider states? What does `can-i-deploy` check? How do you handle async messages?

Rubric:
- Consumer test runs against a Pact mock provider; expectations become a pact file.
- Pact published to a broker with the consumer version (and branch).
- Provider verification replays each interaction against the real provider; provider states set up data.
- `can-i-deploy` checks the matrix of verified versions before deploying to an environment; record deployments.
- Does not catch: business logic errors, performance, provider behavior no consumer uses, semantic misuse.
- Async: message pacts for events.
- Rollout pain: provider teams must own verification in their pipeline.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://docs.pact.io/ , https://martinfowler.com/articles/consumerDrivenContracts.html

### TI-C05 · Hermetic tests
Q: What is a hermetic test, why does test infrastructure care so much about it, and how do you make an integration test that talks to Postgres and a third-party API hermetic?

Follow-ups: What do you give up?

Rubric:
- Hermetic: depends only on declared inputs; same inputs, same result; no shared environments.
- Why: reproducibility, safe parallelism, cacheable results (build systems can skip unchanged tests).
- Postgres: ephemeral container per run or per worker (Testcontainers), migrations applied, unique schema or DB per worker.
- Third party: fake or recorded responses; contract test the boundary separately.
- Control clock, randomness (seeds), and pinned dependency and tool versions.
- Cost: lower fidelity; complement with a small number of non-hermetic smoke tests against real environments.

Source: https://bazel.build/basics/hermeticity , Software Engineering at Google ch. 14 (https://abseil.io/resources/swe-book/html/toc.html)

### TI-C06 · Code coverage
Q: What does code coverage tell you and what doesn't it tell you? If you had to set an engineering-wide coverage standard, how would you keep it from being gamed?

Follow-ups: Line vs branch coverage? Global threshold vs diff coverage?

Rubric:
- Coverage says code executed, not that behavior was verified; zero assertions can give 100%.
- Branch coverage beats line coverage; diff or patch coverage on new code beats a global number.
- Ratchet (never go down) rather than a big-bang threshold.
- Use it to find untested risky code, weighted by criticality; Goodhart's law.
- Mutation testing measures assertion strength.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: Software Engineering at Google ch. 11 (https://abseil.io/resources/swe-book/html/toc.html)

### TI-C07 · Mutation and property-based testing
Q: What does mutation testing find that example-based tests miss? What about property-based testing? Where would you use each?

Follow-ups: Mutation testing is slow. How do you run it in CI?

Rubric:
- Mutation: tool injects small faults; a surviving mutant means no test noticed; measures assertion quality.
- Run on changed files only, or nightly, because it is expensive.
- Property-based: generate many inputs that satisfy invariants; shrinking gives a minimal failing case.
- Good fits: parsers, serializers (round trip), pure functions, state machines.
- Tools: Stryker, mutmut, Hypothesis, fast-check.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-C08 · Test data and isolation
Q: How do you manage database state in tests so they are isolated, fast, and safe to run in parallel?

Follow-ups: Why are shared seed files a problem? How do E2E tests get their data?

Rubric:
- Per-test transaction rollback for unit-ish DB tests; truncate or recreate between tests otherwise.
- Unique data per test (namespaced IDs, run ID plus worker ID) so parallel tests never collide.
- Factories over large shared fixtures or seed files; shared seeds create hidden coupling.
- Template database or snapshot for speed.
- E2E: seed through the API, not the UI; clean up or use throwaway tenants or accounts.
- Clean before, not only after, so a crashed run does not poison the next.

### TI-C09 · Testing async and event-driven systems
Q: How do you test that something happens "eventually" in an event-driven system, without sleeps and without flakes?

Follow-ups: How do you test duplicate delivery? Out-of-order events? The dead-letter queue?

Rubric:
- Poll for the side effect with a timeout (`eventually` or `wait_until`), never a fixed sleep.
- Correlation ID per test so you find your event among others.
- Assert on durable side effects: a row, an object in storage, an emitted event.
- At-least-once delivery means duplicates: send twice, assert processed once (idempotency).
- Out of order: version or timestamp handling.
- Poison messages land in the DLQ with enough context to replay.
- Tracing (trace IDs) to see where it stopped.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-C10 · Shift left and shift right
Q: What do "shift left" and "shift right" mean in practice? Is testing in production a real strategy or an excuse?

Rubric:
- Left: testability in design review, unit and contract tests, static analysis, fast pre-merge feedback.
- Right: feature flags, canaries, synthetic monitoring, observability, production verification.
- They complement; production tells you what pre-merge cannot (real data, scale, integrations).
- Testing in production needs guardrails: flags, blast-radius limits, fast rollback, monitoring.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://martinfowler.com/articles/feature-toggles.html

### TI-C11 · What makes a good test framework
Q: You are building a test framework other engineers will use. From their point of view, what makes it good?

Follow-ups: How do you measure whether it is good?

Rubric:
- First test is easy: examples, generators, one obvious way.
- Fast local runs and the same command locally and in CI.
- Debuggable failures: readable diffs, traces, screenshots or video, logs linked.
- Parallel-safe by default (isolated data, no shared state).
- Thin, stable abstractions (fixtures, page objects) without over-abstraction.
- Docs and an owner; contribution path.
- Measures: adoption, time to write a first test, flake rate, failure diagnosis time.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-C12 · Browser automation architectures
Q: Compare how Selenium WebDriver, Cypress and Playwright drive the browser. Why are some suites more flaky than others?

Rubric:
- Selenium: WebDriver protocol over HTTP to a driver, out of process; explicit waits are on you.
- Cypress: runs inside the browser alongside the app; automatic retrying of commands and assertions; historical limits around multiple tabs and origins.
- Playwright: out of process over a persistent connection (CDP for Chromium, patched protocols for Firefox and WebKit); auto-waiting actionability checks; web-first assertions; browser contexts for cheap isolation; trace viewer.
- Most flakiness is waiting strategy and test data, not the tool.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://playwright.dev/docs/best-practices

### TI-C13 · Testing nondeterministic systems (LLM features and agents)
Q: How would you test a feature whose output is nondeterministic, such as an LLM-powered code reviewer or an agent?

Follow-ups: How do you know your LLM judge is right? What pass threshold do you set?

Rubric:
- Start with error analysis on real outputs before writing metrics.
- Deterministic checks first: schema, required tool calls, contains or excludes, generated code compiles and tests pass.
- Golden dataset of realistic cases, versioned with the prompt.
- LLM-as-judge with a narrow rubric, calibrated against human labels.
- Repeated runs, pass rate, statistical threshold; gate in CI when prompts or models change.
- Track cost and latency as well as quality.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://hamel.dev/blog/posts/evals/

### TI-C14 · Performance and load testing
Q: Explain load, stress, soak and spike tests. What do you measure, and what are the classic mistakes?

Rubric:
- Goals from SLOs; measure latency percentiles (p50, p95, p99), throughput, error rate, saturation.
- Mistakes: averages, coordinated omission, no warm-up, unrealistic data or environment, the load generator being the bottleneck.
- Open vs closed workload models.
- Regression detection needs a baseline and noise handling, not a single run.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

## Coding

Write these in Python (or TypeScript), with tests. Time box: Easy 20 minutes, Intermediate 35, Harder 45. Work in `Drills/scratch/`.

### TI-K01 · Retry with backoff (Easy)
Q: Implement `retry(fn, attempts=3, base_delay=0.1, retry_on=(TimeoutError,), sleep=time.sleep)`. Exponential backoff with full jitter. Only retry on the listed exceptions; re-raise anything else immediately; re-raise the last error when attempts run out. Write tests that never actually sleep.

```python
calls = []
def flaky():
    calls.append(1)
    if len(calls) < 3: raise TimeoutError()
    return "ok"
retry(flaky, attempts=3, sleep=lambda s: None)  # "ok", 3 calls
retry(lambda: 1/0, attempts=3, sleep=lambda s: None)  # ZeroDivisionError after 1 call
```

Rubric:
- Delay `random.uniform(0, base_delay * 2**i)`; no sleep after the last attempt.
- Non-retryable exceptions propagate on first call.
- Injected `sleep` (and ideally `random`) so tests are fast and deterministic.
- Tests: success after retries, gives up after N, non-retryable error, delays bounded.

Source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/

### TI-K02 · wait_until (Easy)
Q: Implement `wait_until(predicate, timeout=5.0, interval=0.1, clock=time.monotonic, sleep=time.sleep)`. Return the first truthy value of `predicate()`. On timeout raise `TimeoutError` including the last value seen. Test it with a fake clock.

Rubric:
- Uses a monotonic clock, not wall time.
- Checks once more at the deadline; never sleeps past the deadline.
- Error message includes the last observed value (debuggability).
- Fake clock advances on `sleep`, so tests run instantly.

### TI-K03 · Slowest tests from JUnit XML (Easy)
Q: Given a JUnit XML string, return a list of `(test_id, seconds, status)` and the 5 slowest tests. `test_id` is `classname.name`. Status is `passed`, `failed`, `error` or `skipped`.

```xml
<testsuites><testsuite name="api">
  <testcase classname="api.users" name="test_create" time="1.20"/>
  <testcase classname="api.users" name="test_delete" time="0.40"><failure message="boom"/></testcase>
  <testcase classname="api.orders" name="test_list" time="3.10"><skipped/></testcase>
</testsuite></testsuites>
```

Rubric:
- `xml.etree.ElementTree`; handles nested `testsuites`, missing `time`.
- Status from child elements `failure`, `error`, `skipped`.
- `heapq.nlargest` or sort; O(n log k) is a nice touch.
- Mentions untrusted input (XML entity expansion: `defusedxml`) if parsing uploads from CI.

### TI-K04 · Shard by duration (Intermediate)
Q: Given `{test_id: seconds}` and `n` shards, assign tests to shards so the slowest shard finishes as early as possible. Unknown durations should still be handled. What is the complexity, and why not round-robin?

```python
shard({"a": 10, "b": 7, "c": 5, "d": 4, "e": 2}, 2)  # e.g. [["a","d"], ["b","c","e"]] -> 14 and 14
```

Rubric:
- Longest processing time first: sort descending, put each test on the currently lightest shard (min-heap). O(n log n).
- Optimal is NP-hard (bin packing); LPT is a known good approximation.
- Unknown durations: use median or a default, then learn from results.
- Round-robin ignores durations and causes stragglers.
- Mentions per-shard setup overhead and that shard count has diminishing returns.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://circleci.com/docs/parallelism-faster-jobs/

### TI-K05 · Flaky detector (Intermediate)
Q: Given CI records `(commit_sha, test_id, status)` where status is `pass` or `fail`, return tests that both passed and failed on the same commit, ranked by flake rate (flaky commits divided by commits the test ran on).

Rubric:
- Group by `(test_id, commit_sha)`, collect status sets; flaky when the set has both.
- Rate per test; sort descending; ties stable.
- O(n) with dicts.
- Discussion: same commit is the key signal; failures across different commits may be real regressions.

### TI-K06 · Minimal test runner (Intermediate)
Q: Write a tiny test runner: given a module, find functions starting with `test_`, run each with optional module-level `setup()` and `teardown()`, record pass, fail (AssertionError) or error (anything else) with the traceback, print a summary, and return exit code 0 or 1.

Rubric:
- Discovery via `inspect.getmembers` or `dir`, deterministic order.
- Teardown runs even when the test fails (`try/finally`).
- Distinguishes failure from error.
- Exit code contract (what CI relies on).
- Bonus: random order with a printed seed.

### TI-K07 · TTL cache with an injected clock (Intermediate)
Q: Implement `TTLCache(ttl, clock=time.monotonic)` with `get(key)` and `set(key, value)`. Expired entries return `None`. Write tests that never sleep.

Rubric:
- Store `(value, expires_at)`; compare against injected clock.
- Lazy expiry on `get`; mention periodic cleanup for memory.
- `FakeClock` with `advance(seconds)`.
- Boundary test: exactly at `expires_at`.

### TI-K08 · Test impact analysis (Harder)
Q: Given a module import graph (`{module: [modules it imports]}`), a map of tests to the modules they import directly, and a list of changed modules, return the tests to run. Then say how this fails in real life and how you'd make it safe.

Rubric:
- Build reverse graph; BFS from changed modules to find all dependents; select tests touching any affected module. O(V + E).
- Failure modes: dynamic imports, config and data files, non-code changes, stale maps.
- Safety net: run everything on main or nightly, run all when unknown files change, monitor escaped failures.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-K09 · Quarantine policy (Harder)
Q: Implement `QuarantinePolicy(window=50, threshold=0.05, release_after=20)`. `record(test_id, flaky: bool)` per run; `is_quarantined(test_id)`. Quarantine when flake rate over the last `window` runs exceeds `threshold`; release after `release_after` consecutive clean runs.

Rubric:
- `deque(maxlen=window)` per test; running count for O(1) updates.
- Separate clean-streak counter for release.
- Minimum sample size before quarantining.
- Discussion: quarantined tests still run and report; each has an owner and a deadline.

### TI-K10 · Bounded concurrency (Harder)
Q: Implement `async def gather_limited(coros, limit)` that runs at most `limit` at a time and returns results in input order. Write a test that proves the limit is never exceeded.

Rubric:
- `asyncio.Semaphore`; results stored by index.
- Test tracks a current and max in-flight counter inside the coroutines.
- Error handling choice stated (fail fast vs collect).

## Debugging

Explain why it misbehaves, give two fixes, and rewrite one.

### TI-D01 · The two-second toast
Q: This Playwright test fails about 1 in 20 runs in CI. Why?

```ts
test('saves profile', async ({ page }) => {
  await page.click('#save');
  await page.waitForTimeout(2000);
  expect(await page.locator('.toast').textContent()).toBe('Saved');
});
```

Rubric:
- Hard sleep: too short on slow CI, wasted time when fast.
- `textContent()` reads once; plain `expect` on a value does not retry.
- Fix: `await expect(page.locator('.toast')).toHaveText('Saved')` (web-first assertion that retries).
- Better locators: `getByRole('button', { name: 'Save' })`.
- If saving is a network call, wait for the response explicitly.

Source: https://playwright.dev/docs/best-practices

### TI-D02 · The mock that never applies
Q: The test calls the real payment service. Why?

```python
# billing.py
from payments import charge
def checkout(cart):
    return charge(cart.total)

# test_billing.py
from unittest.mock import patch
from billing import checkout

@patch("payments.charge")
def test_checkout(mock_charge):
    mock_charge.return_value = "ok"
    assert checkout(Cart(10)) == "ok"
```

Rubric:
- `from payments import charge` binds the name inside `billing`; patching `payments.charge` does not change `billing.charge`.
- Fix 1: `@patch("billing.charge")` (patch where it is looked up).
- Fix 2: `import payments` and call `payments.charge`, or inject the dependency.

Source: https://docs.python.org/3/library/unittest.mock.html#where-to-patch

### TI-D03 · The test that can't fail
Q: This Jest test passes even when `fetchUser` returns the wrong name. Why?

```js
test('loads user', () => {
  fetchUser(1).then(user => {
    expect(user.name).toBe('Ada');
  });
});
```

Rubric:
- The promise is not returned, so the test ends before the assertion runs.
- Fix: `return fetchUser(1).then(...)`, or `async` with `await`, or `await expect(fetchUser(1)).resolves...`.
- `expect.assertions(1)` guards against this.

### TI-D04 · Passes alone, fails in the suite
Q: Each test passes when run alone. In the full suite, or with random ordering, `test_b` fails. Why?

```python
CACHE = {}
def get_user():
    return CACHE.get("user")

def test_a():
    CACHE["user"] = "ada"
    assert get_user() == "ada"

def test_b():
    assert get_user() is None
```

Rubric:
- Module-level state leaks between tests: order dependence.
- Fix: fixture that clears state (autouse), or inject the cache.
- Detect the class of bug: run in random order (`pytest-randomly`) and in parallel in CI.

### TI-D05 · The evening flake
Q: This test fails only between about 7 pm and midnight Eastern. Why?

```python
def test_due_today():
    task = Task(due=date.today())
    assert task.is_due_today()   # is_due_today() compares against datetime.utcnow().date()
```

Rubric:
- `date.today()` is local time; the product compares with the UTC date. From 7 pm EST (8 pm EDT) the UTC date is already tomorrow, so the dates differ until local midnight.
- The flake found a real product bug: inconsistent timezones.
- Fix the code to one timezone-aware clock; inject the clock or freeze time in tests (`time-machine`, `freezegun`).
- Add tests at the boundary times on purpose.

### TI-D06 · The event test
Q: This integration test is flaky, and it fails every time when two CI jobs run at once. Why?

```python
def test_order_event_creates_invoice(producer, db):
    producer.send("orders", {"id": "o-1", "total": 10})
    rows = db.query("select * from invoices where order_id = 'o-1'")
    assert len(rows) == 1
```

Rubric:
- Async: the consumer has not processed the event yet (and the producer may not have flushed).
- Fixed ID `o-1` collides across runs and parallel jobs; the count can be 2.
- Fix: unique ID per test, flush, poll for the row with a timeout.
- Add: send the same event twice and assert one invoice (at-least-once delivery).

### TI-D07 · Parallel CI port clash
Q: After enabling parallel test workers, CI fails with `OSError: [Errno 98] Address already in use`. Locally, tests pass. What is happening and what do you change?

Rubric:
- Tests start servers on a fixed port; parallel workers collide.
- Fix: bind port 0 and read the assigned port, or derive the port from the worker ID.
- General rule: every per-test resource (ports, DBs, temp dirs, accounts) must be per worker.

### TI-D08 · Fixture scope
Q: What is wrong here, and what error or failure will you see?

```python
@pytest.fixture
def db():
    ...

@pytest.fixture(scope="session")
def user(db):
    return db.create_user(email="a@x.com", name="A")

def test_rename(user):
    user.name = "B"; user.save()

def test_default_name(user):
    assert user.name == "A"
```

Rubric:
- A session-scoped fixture cannot use a function-scoped fixture: pytest raises `ScopeMismatch`.
- Even with matching scopes, a shared mutable user makes `test_default_name` order dependent.
- Fix: function scope, or a factory fixture that creates a fresh user per test.

Source: https://docs.pytest.org/en/stable/how-to/fixtures.html

## Scenarios

### TI-S01 · The red, slow main branch
Q: You join as Staff SDET. The E2E suite on main takes 45 minutes and is red 30% of the time. Engineers merge on red. What do you do in your first 30, 60 and 90 days?

Rubric:
- Measure first: classify failures (product bug, test bug, infrastructure); flake rate per test; time to green.
- Stop the bleeding: quarantine with owners and deadlines, not deletion; make red visible.
- Speed: parallelize and shard, fast pre-merge lane plus full post-merge lane, push tests down layers.
- Ownership and visibility: dashboards, weekly report, team-level goals.
- Success metrics with targets; communicate progress.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-S02 · "No time for tests"
Q: A product team says they don't have time to write tests. How do you respond?

Rubric:
- Curiosity first: what makes tests expensive for them (slow, flaky, hard to set up)?
- Remove friction: fixtures, examples, faster runs; pair on the first tests.
- Tie to their pain: incidents, rollbacks, review time.
- Start with the riskiest code, not a blanket mandate.

### TI-S03 · One quality metric
Q: Leadership asks for a single number that says whether quality is improving. What do you give them?

Rubric:
- Push back gently on one number; offer a small balanced set.
- Candidates: change failure rate or escaped defects, time to restore, CI time to feedback, flake rate, coverage of critical services.
- Trends at team level, not individual scorecards; Goodhart.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-S04 · Auto-retry in CI
Q: Should CI automatically retry failed tests?

Rubric:
- Retries hide flakes and real race conditions if they are silent.
- Acceptable only if a pass-on-retry is recorded and flagged, counted toward flake rate, and capped.
- Better: quarantine plus fix; retry infrastructure failures, not assertions.

### TI-S05 · Contract testing rollout
Q: You are asked to roll out contract testing across 20 services. What is your plan?

Rubric:
- Pick the boundary that breaks most often; pilot with one consumer and one provider.
- Broker, versioning, `can-i-deploy` in the pipeline.
- Provider states and who owns verification.
- Champions per team, docs and templates, measure breaks caught.
- Expand in order of risk; don't boil the ocean.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-S06 · The escaped bug
Q: A production incident was caused by a bug your tests "should have caught". What do you do afterwards?

Rubric:
- Blameless; find why it was not caught: no test, wrong layer, test existed but was flaky or ignored, environment differences, data shape.
- Regression test at the lowest layer that catches it.
- Systemic fix (process, tooling, design review), not only the one test.
- Track escaped defects over time.

### TI-S07 · Build vs buy for test analytics
Q: Should we build our own test analytics and test selection, or buy them?

Rubric:
- Criteria: core to the business or not, cost, data ownership, integration with CI provider, time to value, maintenance.
- Start with what the CI provider gives you; build where you have unique needs.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

## System design

### TI-SD01 · Test results platform
Q: Design a test results platform. About 5,000 CI jobs a day across 200 repos upload JUnit XML. Engineers want flaky tests, slowest tests and failure trends; owners get alerted.

Follow-ups: Data model? Test identity when tests are renamed or moved? Flake definition? Retention? How would a coding agent query it?

Rubric:
- Ingestion: CI uploads artifact, event to a queue, parser workers, idempotent writes keyed by run ID.
- Model: run, job, test case, result; commit SHA, branch, attempt.
- Storage: Postgres partitioned by date for recent data, rollups for trends; columnar store if analytics grow.
- Flaky: pass and fail on the same commit; flake rate over a window.
- Ownership from CODEOWNERS; alerts with thresholds and digests, not per failure.
- Agents: an MCP server exposing tools like `find_flaky_tests`.
- Scale math: jobs times tests per job, rows per day.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-SD02 · Monorepo CI under 15 minutes
Q: A monorepo with 300 engineers. The full test suite takes 2 hours run serially. Design CI so PR feedback takes under 15 minutes without losing safety.

Rubric:
- Affected-target selection from the build graph.
- Remote caching of build and test results (requires hermeticity).
- Sharding by historical duration; autoscaled runners.
- Tiers: fast pre-merge, merge queue, full post-merge, nightly.
- Flake quarantine so the queue stays green.
- Metrics: p50 and p90 time to feedback, queue time, cost per PR.

Source: Software Engineering at Google ch. 23 and 18 (https://abseil.io/resources/swe-book/html/toc.html)

### TI-SD03 · E2E framework for a new org
Q: Design the E2E test framework for a new product org: 5 teams, a React front end, REST and event-driven backends.

Rubric:
- Tool choice with reasons (Playwright: isolation, auto-waiting, traces).
- Auth via API with stored state, not UI login per test.
- Test data seeded through APIs, unique per worker.
- Locator policy (roles, test IDs).
- Environments: ephemeral per PR vs shared staging trade-off.
- Reporting with traces and video on failure; ownership and contribution model; only critical journeys.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-SD04 · Test environments
Q: Ephemeral environments per PR or a shared staging environment? Design the approach for a 30-service system.

Rubric:
- Shared staging: cheap, but contention, drift, and broken by others.
- Ephemeral: isolation and confidence, but cost, spin-up time, data seeding, and dependency fidelity.
- Hybrid: run changed services, route the rest to shared baselines (request routing by header).
- TTLs and cleanup; seeding; cost controls.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-SD05 · LLM eval harness with a CI gate
Q: Design an eval harness for a Claude Code skill that writes tests for pull requests. Prompt or model changes must not ship if quality drops.

Rubric:
- Dataset of real PR diffs with expected risks and tests.
- Deterministic checks: generated tests compile, run, pass on the PR, fail on a reverted fix (mutation-style).
- LLM judge for the rest, calibrated against human labels.
- Repeat runs, pass rates, threshold with variance in mind.
- Versioned prompts and datasets; CI gate on change; cost budget.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-SD06 · Load testing an event pipeline
Q: Design load testing for a pipeline that processes billions of events a day.

Rubric:
- Goals: throughput, end-to-end latency percentiles, consumer lag, error and DLQ rate.
- Traffic: replay sampled production shapes vs synthetic; realistic key distribution (hot partitions).
- Scale the generator; isolate the environment; watch cost.
- Measure latency with event timestamps end to end.
- Regression baselines in CI or nightly.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

## Your experience

Answer in about two minutes: situation, what you did, numbers, what changed, what you'd do differently. These are prompts: replace or add cards with the stories your own interviews keep asking for.

### TI-E01 · A test framework you built or rebuilt
Q: Walk me through a test framework or harness you built or significantly changed. What decisions did you make, and what would you change now?

Rubric:
- Why that tool or design at the time, and what it covered.
- Who adopted it and how you know (usage, not just availability).
- What you'd change now, with a concrete reason.
- Honest scope: what you led vs what you helped with.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-E02 · Getting a quality standard adopted
Q: Tell me about getting a testing or quality standard adopted across teams. Who pushed back and how did you handle it?

Rubric:
- The proposal and the evidence behind it.
- The pushback, in the other side's terms, and what you changed because of it.
- How it rolled out (pilot, ranking by risk, reporting).
- The outcome, with a number if you have one.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-E03 · Making CI faster or more reliable
Q: Tell me about a time you made a CI pipeline or test suite faster or more trustworthy.

Rubric:
- How you found the bottleneck (data, not guesses).
- What you changed and why that over alternatives.
- Before and after numbers.
- What you'd measure next.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### TI-E04 · Disagreeing on a release
Q: Tell me about a time you disagreed with shipping something. What did you do?

Rubric:
- The risk, stated in user or business terms.
- How you raised it and who decided.
- What happened, and what you learned about influence without authority.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.
