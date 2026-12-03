# Backend and Platform Engineering Interview Questions (BP track)

A backend and platform engineering track: owning production services and the platforms they run on. `backend-core.md` (BE) covers the distributed-systems basics (delivery semantics, idempotency, retries, isolation levels, Kafka, outbox, REST, caching, observability, rate limiting); this track does not repeat those cards.

Card format: `### ID · title`, then `Q:` (shown), `Follow-ups:`, `Rubric:`, `Story:`, `Source:` (hidden until grading).

Honesty rule for this track: where a card asks for experience you don't have (owning production services, on-call, rollouts), the model answer says so plainly and answers from what you did instead, per the "Do not claim" list in `Resumes/master.md`.

## Concepts

### BP-C01 · Database indexes
Q: How does a B-tree index work in Postgres? When does a composite index help a query, and when do indexes hurt?

Follow-ups: How would you find out why a query is slow?

Rubric:
- A B-tree keeps keys sorted, so it serves equality, range and ORDER BY lookups in O(log n).
- Composite index: the leftmost-prefix rule; `(tenant_id, created_at)` serves `WHERE tenant_id = ? ORDER BY created_at` but not `created_at` alone.
- Covering (index-only) scans with INCLUDE columns; partial indexes for hot subsets.
- Indexes cost write throughput, storage and vacuum work; low-selectivity columns rarely help.
- Diagnose with `EXPLAIN (ANALYZE, BUFFERS)`: seq scan vs index scan, estimated vs actual rows, stale statistics (`ANALYZE`).

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://www.postgresql.org/docs/current/indexes.html

### BP-C02 · Connection pooling
Q: Why do services pool database connections? What goes wrong when you scale out pods or Lambdas against one Postgres, and how do you fix it?

Rubric:
- Each Postgres connection is a backend process with real memory cost; `max_connections` is finite.
- Pool per process, sized to the work (not "as big as possible"); total = pool size times instances.
- Scaling instances multiplies connections until the database refuses them or slows down.
- Fixes: an external pooler (PgBouncer in transaction mode, RDS Proxy for Lambda), smaller per-instance pools, timeouts on acquiring a connection.
- Transaction pooling breaks session state (SET, session advisory locks, some prepared-statement setups).

Source: https://www.pgbouncer.org/features.html

### BP-C03 · Replication and read replicas
Q: What do read replicas buy you, and what bugs do they introduce? Explain replication lag and read-your-writes.

Rubric:
- Replicas scale reads and give failover targets; writes still go to the primary.
- Asynchronous replication means lag: a user writes, then reads from a replica and does not see the write.
- Fixes: read your own writes from the primary for a window, route by session, or wait for the replica to catch up to a known position.
- Synchronous replication trades write latency for durability.
- Failover can lose recent writes under async replication.

Source: Designing Data-Intensive Applications, ch. 5 (https://dataintensive.net/)

### BP-C04 · Partitioning and sharding
Q: How would you split a table or dataset that no longer fits on one machine? Compare range and hash partitioning, and explain hot keys and resharding.

Rubric:
- Range: good for range scans, prone to hot spots (time-ordered keys all hit the newest partition).
- Hash: spreads load, loses range scans.
- Consistent hashing or many virtual partitions make resharding move less data.
- Hot keys (one huge tenant) need splitting, caching or a dedicated shard.
- Cross-shard queries and transactions get expensive; choose the key from the dominant access pattern (often tenant ID in B2B SaaS).

Source: Designing Data-Intensive Applications, ch. 6 (https://dataintensive.net/)

### BP-C05 · Consistency models and CAP
Q: What does the CAP theorem actually say, and why is "pick two" misleading? Explain linearizability vs eventual consistency with an example.

Rubric:
- CAP: during a network partition, choose between consistency (linearizability) and availability; without partitions both are possible.
- PACELC: else (no partition), trade latency against consistency.
- Linearizable: every read sees the latest completed write, as if there were one copy.
- Eventual: replicas converge if writes stop; reads may be stale.
- Pick per operation: account balance or uniqueness needs strong consistency; a feed or a like count can be eventual.

Source: https://martin.kleppmann.com/2015/05/11/please-stop-calling-databases-cp-or-ap.html

### BP-C06 · Queues vs streams
Q: Compare SQS (a queue) with Kafka (a log). When would you choose each?

Rubric:
- SQS: per-message acknowledgement (delete), visibility timeout redelivers unacked messages, no replay after deletion, scales without partitions to manage.
- SQS Standard is at-least-once with best-effort ordering; FIFO gives ordering per message group and deduplication within a 5-minute window.
- Kafka: an append-only log per partition, consumers track offsets, replay is possible, multiple consumer groups read independently, ordering per partition.
- Choose a queue for task distribution, and a log for event streams that several consumers read or that need replay.
- Both need idempotent consumers and a dead-letter path.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html

### BP-C07 · Zero-downtime schema migrations
Q: How do you rename a column, or add a NOT NULL column, on a busy Postgres table without downtime?

Follow-ups: How do you build an index on a large table without blocking writes?

Rubric:
- Expand and contract: add the new column, dual-write, backfill in batches, switch reads, stop old writes, drop the old column in a later deploy.
- Old and new code run at the same time during a deploy, so every step must be compatible with both.
- NOT NULL: add the column nullable (or with a constant default, which is fast since Postgres 11), backfill, add a `CHECK ... NOT VALID` constraint, `VALIDATE` it, then set NOT NULL.
- `CREATE INDEX CONCURRENTLY` avoids blocking writes; it cannot run inside a transaction and can leave an invalid index on failure.
- Set `lock_timeout` so a migration waiting on a lock does not queue every query behind it.

Source: https://www.postgresql.org/docs/current/sql-createindex.html

### BP-C08 · Authentication and authorization for APIs
Q: How should a B2B SaaS API authenticate users and machines, and where do authorization bugs usually hide?

Rubric:
- AuthN: OAuth 2.0 / OIDC for users; client credentials or scoped API keys for machines; short-lived access tokens with refresh.
- JWTs: verify signature, expiry, audience and issuer; revocation is hard, so keep them short-lived.
- AuthZ: check on every request, server side, against the resource's tenant and the caller's role.
- The common bug is broken object-level authorization (IDOR): fetching `/orgs/123/findings/456` without checking 456 belongs to 123.
- Test it: cross-tenant requests in the test suite, not just happy paths.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/

### BP-C09 · Multi-tenant data isolation
Q: Compare shared tables with a tenant ID, schema per tenant, and database per tenant. How would you make it hard to leak one tenant's data to another?

Rubric:
- Shared tables: cheapest and simplest to operate; isolation depends on every query filtering by tenant.
- Schema or database per tenant: stronger isolation and per-tenant restore, more operational cost and migration fan-out.
- Defense in depth: Postgres row-level security keyed on a session setting, tenant ID in every index and key, tenant-scoped repositories in code.
- Noisy neighbors: per-tenant rate limits and quotas; big tenants may need their own shard.
- Cross-tenant tests in CI.

Source: https://www.postgresql.org/docs/current/ddl-rowsecurity.html

### BP-C10 · Serverless on AWS
Q: What are the trade-offs of building a backend on AWS Lambda? What changes in how you design and test the code?

Rubric:
- Pros: no servers, scales to zero, pay per use, good for spiky and event-driven work.
- Limits: 15-minute maximum duration, cold starts, concurrency limits (account and reserved), payload size limits.
- Asynchronous invocations and SQS triggers can deliver more than once, so handlers must be idempotent.
- SQS batches: report partial batch failures so one bad message does not retry the whole batch; set a dead-letter queue.
- Database connections: use RDS Proxy or DynamoDB; open connections outside the handler for reuse.
- Testing: keep business logic in plain functions with unit tests; integration-test against real AWS in an ephemeral stack, or local emulators with care.

Source: https://docs.aws.amazon.com/lambda/latest/dg/welcome.html

### BP-C11 · Kubernetes for service owners
Q: What does a service owner need to know about running on Kubernetes? Cover probes, resource requests and limits, and rolling updates.

Rubric:
- Deployment manages ReplicaSets; a Service gives stable discovery over pods.
- Readiness failing removes a pod from Service endpoints; liveness failing restarts it; startup probes protect slow starts.
- Liveness should not check dependencies, or one database blip restarts everything.
- Requests drive scheduling; exceeding a memory limit gets the container OOMKilled; CPU limits throttle.
- Rolling updates with maxSurge and maxUnavailable; PodDisruptionBudgets for voluntary disruptions; handle SIGTERM gracefully.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/

### BP-C12 · SLIs, SLOs and error budgets
Q: What are SLIs, SLOs and error budgets, and how do they change what a team works on?

Rubric:
- SLI: a measured ratio of good events (requests under 300 ms, successful ingests).
- SLO: a target for the SLI over a window (99.9% over 30 days); SLA is the contractual version with consequences.
- Error budget: 1 minus the SLO (99.9% over 30 days is about 43 minutes); spending it freezes risky launches, a surplus allows faster shipping.
- Alert on burn rate, not on every blip.
- Pick SLIs from what users feel, not CPU usage.

Source: https://sre.google/sre-book/service-level-objectives/

### BP-C13 · Terraform state
Q: What is Terraform state, why does it matter, and how do teams work on the same infrastructure safely?

Rubric:
- State maps resources in code to real resource IDs; plan diffs desired config against state and reality.
- Remote backend with locking so two applies do not race; state can contain secrets, so restrict and encrypt it.
- Drift: changes made outside Terraform show up in plan; import existing resources rather than recreate them.
- Modules for reuse; separate state per environment or component to limit blast radius.
- Plan in CI on every PR, apply from a controlled pipeline.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://developer.hashicorp.com/terraform/language/state

### BP-C14 · Graceful shutdown, backpressure and load shedding
Q: What should a service do when it receives SIGTERM, and what should it do when it gets more traffic than it can handle?

Rubric:
- On SIGTERM: fail readiness, stop accepting new work, finish in-flight requests within a deadline, commit offsets or release messages, then exit.
- Backpressure: bounded queues and concurrency limits, so overload slows producers instead of exhausting memory.
- Load shedding: reject early (429 or 503) with Retry-After rather than time out everything; prioritize critical traffic.
- Timeouts and deadlines propagate across calls.

Source: https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/

### BP-C15 · Concurrency in Python services
Q: When would you use asyncio, threads or processes in a Python backend, and what does the GIL change?

Rubric:
- CPython's GIL lets one thread run Python bytecode at a time (an optional free-threaded build exists from 3.13).
- I/O-bound work: asyncio or threads both scale, because waiting releases the GIL.
- CPU-bound work: processes (multiprocessing, a worker pool) or native code.
- asyncio pitfalls: a blocking call stalls the event loop; use async drivers or run blocking work in an executor.
- Bound concurrency with semaphores so you do not open 10,000 connections at once.

Source: https://docs.python.org/3/library/asyncio.html

## Coding

### BP-K01 · Key-value store with transactions (Intermediate)
Q: Implement an in-memory key-value store with `set`, `get`, `delete`, `count(value)` (how many keys hold that value), and nested transactions: `begin`, `rollback`, `commit`. Write tests.

Rubric:
- Stack of change logs (or of overlay dicts); rollback undoes only the innermost transaction; commit flattens all.
- `count` stays O(1) by maintaining a value-to-count map that is also undone on rollback.
- Rollback or commit with no transaction returns an error, not a crash.
- Tests: nested rollback, commit inside nested, delete then rollback, count after each step.

### BP-K02 · Consistent hashing ring (Intermediate)
Q: Implement a consistent hashing ring with virtual nodes: `add_node`, `remove_node`, `get_node(key)`. Show with a test that adding a node moves only a small share of keys.

Rubric:
- Sorted list of hash positions with `bisect`; wrap around at the end.
- Virtual nodes (for example 100 per node) smooth the distribution.
- Stable hash (md5 or sha1 of a string), not Python's randomized `hash()`.
- Test: 10,000 keys, 4 nodes, add a fifth; roughly 1/5 of keys move, and every moved key moved to the new node.

### BP-K03 · Sliding-window service metrics (Intermediate)
Q: Given a stream of `(timestamp, endpoint, latency_ms, status)` records, implement `record(...)` and `stats(endpoint, now)` returning request count, error rate (5xx) and p95 latency over the last 60 seconds. Write tests with explicit timestamps.

Rubric:
- Per-endpoint deque; evict entries older than the window on each call.
- p95 by sorting the window (fine for interviews), mentioning histograms or t-digest for scale.
- Define p95 precisely (nearest-rank) and test it.
- Edge cases: empty window, all errors, out-of-order timestamps (state an assumption).

### BP-K04 · Job runner with retries and a dead-letter list (Intermediate)
Q: Implement `JobRunner(max_attempts, base_delay, clock)` with `submit(job_id, fn)` and `run_due()`. Failed jobs retry with exponential backoff; after `max_attempts` they go to a dead-letter list. Test it with a fake clock.

Rubric:
- Heap of `(due_time, seq, job)`; `run_due` pops everything due at the current clock.
- Delay `base_delay * 2 ** (attempt - 1)`, optionally with jitter injected for tests.
- Dead-letter record keeps the job ID, attempts and last error.
- Tests: success first try, success on retry, exhausted to dead-letter, not run before due.

### BP-K05 · Paginated API client (Intermediate)
Q: Write `fetch_all(client, path)` that follows cursor pagination until there is no next cursor, and handles HTTP 429 by waiting for `Retry-After` and retrying. Test it with a fake client, without real sleeps.

Rubric:
- Loop on `next_cursor`; stop on missing or empty cursor; guard against a repeated cursor (infinite loop).
- On 429, sleep via an injected function for `Retry-After` seconds; cap retries.
- Raise on other 4xx; retry 5xx a bounded number of times.
- Tests: three pages, a 429 in the middle, a repeated cursor.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-K06 · A small HTTP service (Harder)
Q: Build a small HTTP API (FastAPI or Flask) for `POST /orgs/{org_id}/findings` and `GET /orgs/{org_id}/findings?cursor=`. Support an `Idempotency-Key` header on POST, validate input, store in SQLite, and paginate. Write tests with the framework's test client.

Rubric:
- Validation returns 422 (or 400) with a clear error body.
- Idempotency: store the key with the response per org; a repeat returns the stored response; same key with a different body returns 409 or 422.
- Cursor pagination on a stable sort key (`created_at, id`).
- Tenant scoping: one org cannot read another's findings, with a test.
- Tests run against a fresh database per test.

## Debugging

### BP-D01 · The p99 spike
Q: After a deploy, p50 latency is unchanged but p99 tripled. Walk me through finding the cause.

Rubric:
- Check whether the deploy is the cause first: compare by version, roll back if users are hurt.
- Tail-only symptoms suggest contention: connection pool waits, lock waits, GC pauses, one slow dependency or one bad host or pod.
- Slice the latency by endpoint, host, tenant and dependency; look at traces of slow requests specifically.
- Look for new N+1 queries or a missing index on a new query path.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-D02 · "Timeout acquiring connection"
Q: After scaling a service from 10 to 40 pods for a traffic spike, requests start failing with "timeout acquiring connection" and the database CPU is low. What is happening?

Rubric:
- 40 pods times pool size exceeds `max_connections`, or the database spends its time on connection overhead.
- Low CPU with errors points to connection limits, not query cost.
- Fixes: a pooler (PgBouncer, RDS Proxy), smaller per-pod pools, autoscaling limits tied to database capacity.
- Longer term: alert on pool wait time and connection count.

### BP-D03 · Pods restart every few hours
Q: A service's pods restart every few hours under load. Some show `OOMKilled`, others show failed liveness probes. How do you investigate?

Rubric:
- OOMKilled: memory use exceeds the limit; check for a leak (memory grows over time) vs undersized limits (memory jumps with load).
- Liveness failures under load: the probe endpoint is slow because the process is saturated, or the probe checks a dependency; liveness should be cheap and local.
- Fix probe timeouts and separate readiness from liveness; profile memory (heap snapshots, tracemalloc in Python).
- Restarts can cascade: fewer pods carry more load and fail faster.

### BP-D04 · Consumer lag keeps growing
Q: A queue consumer's lag has grown steadily for two hours. Error rates look normal. What do you check?

Rubric:
- Throughput: did producer volume rise, or did per-message processing slow (a slow dependency, a new query)?
- A poison message retried forever blocks a partition or ordered group; check redeliveries and the dead-letter queue.
- Partition skew: one hot partition lags while others are idle.
- Rebalance loops when processing exceeds the poll or visibility timeout, causing repeated redelivery.
- Fixes: scale consumers up to the partition count, batch work, move poison messages aside.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-D05 · The query that got slow
Q: An endpoint that took 50 ms last quarter now takes 3 seconds. No code changed. How do you find out why?

Rubric:
- Data growth changed the plan: `EXPLAIN ANALYZE` shows a sequential scan or a bad join order.
- Stale statistics: run ANALYZE; check autovacuum and table bloat.
- Index exists but cannot be used: wrong column order, a function on the column, type mismatch.
- Fix with the right index (built concurrently), then add a regression check on query count or latency.

### BP-D06 · Duplicate records after timeouts
Q: Customers report duplicate records created during a period of high latency. What happened and how do you fix it?

Rubric:
- The client or a gateway timed out and retried a non-idempotent POST that had actually succeeded.
- Fix: idempotency keys stored with the result; unique constraints on natural keys; retries only for idempotent operations.
- Clean up existing duplicates carefully (dedupe script with a dry run).
- Add a test that sends the same request twice and concurrently.

## Scenarios

### BP-S01 · The first 15 minutes of an incident
Q: You are paged: the API's error rate is 20% and climbing. Walk me through the first 15 minutes.

Rubric:
- Acknowledge, open an incident channel, name an incident lead and a communicator.
- Mitigate before diagnosing: roll back the latest deploy or flag, shed load, fail over.
- Use dashboards to scope it: which endpoints, tenants, regions; what changed recently.
- Communicate status on a fixed cadence to support and customers.
- After: a blameless postmortem with action items that change the system, not just people.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://sre.google/sre-book/managing-incidents/

### BP-S02 · Self-host or managed?
Q: Your team wants to run its own Kafka cluster instead of using a managed queue. How do you decide?

Rubric:
- What the workload actually needs: replay, multiple consumers, throughput, ordering.
- Total cost: on-call, upgrades, capacity planning, expertise; managed services trade money for people's time.
- Lock-in and portability; compliance and data residency.
- Start managed unless a requirement rules it out; revisit with data.

### BP-S03 · Split the service?
Q: A teammate wants to split a growing monolith into microservices. How do you evaluate that?

Rubric:
- What problem is it solving: deploy contention, scaling one hot path, team ownership?
- Costs: network calls fail, distributed transactions, harder debugging and local dev, contract management.
- Middle steps: a modular monolith with enforced boundaries; extract one service with clear ownership first.
- Contract tests and tracing are prerequisites, not afterthoughts.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

## System design

### BP-SD01 · Multi-tenant SaaS API
Q: Design the backend for a multi-tenant B2B SaaS product: API, auth, data model, per-tenant rate limits, and an audit log customers can query.

Rubric:
- API gateway plus stateless services; tenant resolved from the token, never from the request body.
- Data: shared Postgres with tenant ID in every key, row-level security; shard by tenant when needed.
- Per-tenant rate limits (token bucket in Redis) and quotas.
- Audit log: append-only, written in the same transaction or via an outbox, queryable by tenant and time, with retention.
- Testing: cross-tenant isolation tests, contract tests, load tests per tenant size.

### BP-SD02 · Serverless ingestion on AWS
Q: Design a serverless pipeline on AWS that ingests security findings from thousands of customer cloud accounts, normalizes them, and makes them searchable within a few minutes.

Rubric:
- Collect via scheduled pulls (EventBridge Scheduler plus Lambda) or customer-side pushes; cross-account IAM roles with external IDs.
- SQS between stages for buffering and retries; dead-letter queues; idempotent handlers keyed on finding ID and version.
- Fan-out per account to stay within Lambda limits; concurrency caps protect downstream stores.
- Storage: raw to S3, normalized to DynamoDB or Postgres, search via OpenSearch.
- Observability: per-stage lag and error metrics; an SLO on end-to-end freshness.
- Testing: contract tests on the normalized schema, fixture findings per source, an ephemeral stack in CI.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-SD03 · Background job service
Q: Design a background job system for a SaaS product: scheduled jobs, one-off jobs, retries, priorities, and visibility into failures.

Rubric:
- Durable queue (SQS, or Postgres with `SELECT ... FOR UPDATE SKIP LOCKED` at modest scale); workers pull jobs.
- At-least-once execution, so jobs are idempotent; visibility timeout or a lease with a heartbeat.
- Retries with backoff and a dead-letter state; priorities via separate queues.
- Scheduling: one scheduler that enqueues due jobs, with leader election or a lock so it runs once.
- An operator view: status, attempts, last error, replay.

### BP-SD04 · Notification service
Q: Design a service that sends notifications over email, Slack and webhooks, respecting user preferences, without sending duplicates.

Rubric:
- Producers emit events; the service resolves recipients and preferences, then enqueues one message per channel.
- Per-channel workers with provider rate limits, retries and DLQs.
- Dedupe by event ID plus recipient plus channel; digests and quiet hours.
- Provider failover for email; webhook signing.
- Metrics: delivery latency and failure rate per channel.

### BP-SD05 · CI results service
Q: Design a service that ingests CI results from GitHub Actions webhooks for many repos and answers "which tests are flaky?" and "what is our pass rate this week?"

Rubric:
- Webhook receiver verifies signatures, dedupes by delivery ID, enqueues; returns fast.
- Workers fetch JUnit artifacts, parse, upsert runs and test cases in Postgres (unique on run ID plus test ID).
- Flaky: the same test failed then passed on the same commit; precompute per test over a window.
- API for queries; SLO on ingest freshness; backfill from the GitHub API for missed webhooks.
- Testing: recorded webhook payloads, a fault test that kills a worker mid-batch.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

## Your experience

Answer in about two minutes: situation, what you did, numbers, what changed, what you'd do differently. These are prompts: replace or add cards with the stories your own interviews keep asking for.

### BP-E01 · Why this role now?
Q: Why are you moving toward this kind of role, and why now?

Rubric:
- A forward-looking reason, tied to work you've enjoyed.
- Evidence you've already started (projects, scope at work).
- No negativity about a past employer.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-E02 · A distributed failure you tracked down
Q: Tell me about a hard failure across services that you tracked down. How did you find it?

Rubric:
- Symptoms and first hypotheses.
- The tools and signals you used (logs, traces, metrics, data checks).
- Root cause and the fix.
- What you added so it wouldn't recur.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-E03 · Designing for failure
Q: Tell me about a time you designed or tested a system for failure: retries, timeouts, idempotency, back-pressure.

Rubric:
- The failure modes you considered.
- What you built or tested, and how.
- What you'd add now.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-E04 · A design doc you wrote
Q: Walk me through a design doc you wrote. What alternatives did you reject and why?

Rubric:
- The problem and constraints.
- Two or more alternatives with real trade-offs.
- How review changed the design.
- What happened after it shipped.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BP-E05 · Production ownership
Q: Tell me about owning something in production: on-call, an incident, an SLO.

Rubric:
- If you have it: the incident, your role, the follow-ups.
- If you don't: say so plainly, then answer from how you'd run it and the closest thing you've done.
- How you'd measure reliability.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.
