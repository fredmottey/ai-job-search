# Backend Core Interview Questions (the backend basics most engineering loops ask)

Not a full backend track. These are the backend questions Staff test infrastructure and DevEx panels ask, because testing distributed systems means understanding them. Weighted lower in the daily mix.

Card format: `### ID · title`, then `Q:` (shown), `Follow-ups:`, `Rubric:`, `Story:`, `Source:` (hidden until grading).

## Concepts

### BE-C01 · Delivery semantics
Q: Explain at-most-once, at-least-once and exactly-once delivery. What does Kafka actually give you, and what does "exactly once" really mean end to end?

Rubric:
- At most once: may lose; at least once: may duplicate; exactly once: effect happens once.
- Kafka: idempotent producer avoids duplicates from producer retries; transactions make consume, process, produce atomic within Kafka.
- Side effects outside Kafka (a database write, an email) still need idempotent consumers.
- Offset commit timing decides loss vs duplicates.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://kafka.apache.org/documentation/ (Design: message delivery semantics)

### BE-C02 · Idempotency
Q: What makes an API endpoint or a message consumer idempotent? How do idempotency keys work?

Rubric:
- Same request applied twice has the same effect as once.
- Idempotency key from the client; server stores key with the result, returns the stored result on repeats; expiry.
- Consumers: dedupe by event ID in the same transaction as the write, or use naturally idempotent writes (upserts).
- PUT and DELETE are idempotent by definition; POST is not.
- How to test: send twice, assert one effect; concurrent duplicates.

Source: https://stripe.com/blog/idempotency

### BE-C03 · Timeouts, retries and backoff
Q: How should a service retry calls to a dependency? What is a retry storm and how do you prevent it?

Rubric:
- Timeouts on every call; retry only retryable, idempotent operations.
- Exponential backoff with jitter; cap attempts.
- Retry storm: retries at every layer multiply load on a struggling dependency; retry at one layer, retry budgets, circuit breakers.
- Test it with fault injection: latency, errors, dropped connections.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/

### BE-C04 · Transaction isolation
Q: Explain the SQL isolation levels and the anomalies each one allows. What is Postgres's default, and what is write skew?

Rubric:
- Anomalies: dirty read, non-repeatable read, phantom read, lost update, write skew.
- Postgres default is Read Committed; its Repeatable Read is snapshot isolation; Serializable uses SSI and may abort transactions, which you must retry.
- Write skew: two transactions read the same condition and write different rows, breaking an invariant (two doctors both go off call).
- Testing concurrency bugs: run conflicting transactions deliberately in parallel.

Source: https://www.postgresql.org/docs/current/transaction-iso.html

### BE-C05 · Kafka partitions and consumer groups
Q: How do partitions, keys and consumer groups work in Kafka? Where are ordering guarantees, and what happens in a rebalance?

Rubric:
- Ordering only within a partition; key decides partition.
- Each partition is consumed by one consumer in a group; parallelism limited by partition count.
- Rebalance on join or leave pauses consumption and can cause duplicates if offsets were not committed.
- Consumer lag is the key health metric; hot keys create hot partitions.

### BE-C06 · The outbox pattern
Q: A service must update its database and publish an event. Why is doing both directly a problem, and how does the outbox pattern fix it?

Rubric:
- Dual write: one can succeed and the other fail; no atomicity across DB and broker.
- Outbox: write the event to an outbox table in the same DB transaction; a relay (polling or CDC) publishes it.
- Gives at-least-once publishing; consumers must be idempotent.

Source: Designing Data-Intensive Applications (https://dataintensive.net/)

### BE-C07 · REST API design
Q: What makes a REST API easy to use and evolve? Cover status codes, pagination, and versioning.

Rubric:
- Resources and correct methods; meaningful status codes (400 vs 404 vs 409 vs 422 vs 429).
- Cursor pagination over offset for large or changing data.
- Additive changes are safe; breaking changes need a version or a new field; consumer-driven contracts detect breaks.
- Consistent error format.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### BE-C08 · Caching
Q: Explain cache-aside, write-through and TTL-based invalidation. What is a cache stampede and how do you prevent it?

Rubric:
- Cache-aside: read from cache, on miss load and fill. Write-through: write both.
- Invalidation is the hard part: TTLs, explicit invalidation on writes, versioned keys.
- Stampede: many misses at expiry hit the DB together; fix with request coalescing, locks, jittered TTLs, early refresh.

### BE-C09 · Observability
Q: Logs, metrics and traces: what is each good for? What are RED and USE?

Rubric:
- Metrics for trends and alerts; logs for detail; traces for where time went across services.
- RED for services: rate, errors, duration. USE for resources: utilization, saturation, errors.
- Correlation IDs across logs and traces; watch metric label cardinality.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://sre.google/sre-book/table-of-contents/ (ch. 6, Monitoring Distributed Systems)

### BE-C10 · Rate limiting
Q: Compare token bucket, leaky bucket, fixed window and sliding window rate limiting.

Rubric:
- Token bucket: allows bursts up to capacity, refills at a rate.
- Leaky bucket: smooths output to a constant rate.
- Fixed window: simple, burst at window edges; sliding window log or counter fixes that.
- Distributed limits need shared state (Redis) or approximate local limits.

## Coding

### BE-K01 · Token bucket (Intermediate)
Q: Implement `TokenBucket(capacity, refill_per_sec, clock=time.monotonic)` with `allow() -> bool`. Write tests with a fake clock: bursts up to capacity, then refill over time.

Rubric:
- Refill lazily on each call from elapsed time; cap at capacity; float tokens.
- Fake clock tests: burst, deny, refill partial, never exceed capacity.

### BE-K02 · Idempotent consumer (Intermediate)
Q: Implement `handle(event, store)` for events `{"id", "account", "version", "balance"}`. Apply each event once, ignore duplicates, and ignore events older than the stored version. Test duplicates and out-of-order delivery.

Rubric:
- Processed-ID set or version check; both persisted with the write (same transaction in real life).
- Out of order: skip if `version <= stored_version`.
- Tests for duplicate, older, newer, first event.

### BE-K03 · LRU cache (Intermediate)
Q: Implement an LRU cache with O(1) `get` and `put` and a fixed capacity. Write tests for eviction order.

Rubric:
- Hash map plus doubly linked list, or `OrderedDict` with `move_to_end` and `popitem(last=False)`.
- `get` updates recency; `put` on an existing key updates and moves it.
- Tests: eviction of least recent, update moves key, capacity 1.

## System design

### BE-SD01 · Webhook delivery
Q: Design a webhook delivery system for customers: retries, signing, ordering, a dead-letter queue. Then tell me how you would test it.

Rubric:
- Queue per customer endpoint; workers with timeouts; exponential backoff; give up to a DLQ with replay.
- HMAC signatures with timestamps (replay protection); idempotency via event IDs.
- Ordering only if required (per-key queues); most systems say "not ordered".
- Testing: fake receiver that fails, times out, duplicates; verify signature; chaos on workers.

### BE-SD02 · Event ingestion and its test strategy
Q: Design an event ingestion pipeline for billions of security events a day, and describe how you would test it at each layer.

Rubric:
- Ingest API or agents, broker (partitioned by tenant or key), stream processors, storage, query.
- Backpressure, DLQ, schema evolution (registry), idempotent processing.
- Test strategy: unit for transforms, contract tests for schemas, integration with containers, E2E on synthetic events with correlation IDs, load tests on lag and latency, fault injection.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.
