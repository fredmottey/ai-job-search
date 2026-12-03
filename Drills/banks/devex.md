# Best Developer Experience Interview Questions

Covers Developer Experience, Developer Productivity and CI infrastructure roles. CI feedback speed, flaky tests and test environments live in `test-infra.md`; DevEx panels ask those too, and the drill interleaves both decks.

Card format: `### ID · title`, then `Q:` (shown), `Follow-ups:`, `Rubric:`, `Story:`, `Source:` (hidden until grading).

## Concepts

### DX-C01 · What DevEx is
Q: What is developer experience, and how is it different from developer productivity and from platform engineering?

Rubric:
- DevEx is how developers experience their work; the 2023 DevEx framework names three dimensions: feedback loops, cognitive load, flow state.
- Productivity is the outcome (delivered value); DevEx is a leading driver of it.
- Platform engineering builds an internal platform run as a product; it is one way to improve DevEx.
- Measure with both perception (surveys) and system data.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://queue.acm.org/detail.cfm?id=3595878

### DX-C02 · DORA metrics
Q: What are the DORA metrics, how would you compute them from real Git, CI/CD and incident data, and how do they get misused?

Rubric:
- Throughput: deployment frequency, lead time for changes (commit to production).
- Stability: change failure rate, time to recover from a failed deployment (renamed from MTTR); recent reports add a rework rate. Check dora.dev for the current set.
- Data: deploy events, commit timestamps, incidents or rollbacks linked to deploys.
- Misuse: individual scorecards, comparing teams with different contexts, gaming deploy counts.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://dora.dev/

### DX-C03 · SPACE
Q: What is the SPACE framework, and why does it insist on more than one metric?

Rubric:
- Satisfaction and well-being, Performance, Activity, Communication and collaboration, Efficiency and flow.
- Use at least three dimensions, mixing perceptual and system data.
- Any single metric (commits, PR count) gets gamed or misread.

Source: https://queue.acm.org/detail.cfm?id=3454124

### DX-C04 · Paved roads
Q: What is a paved road or golden path, and how do you get teams to adopt it without a mandate?

Rubric:
- The supported, easiest way to do a common task (new service, CI, deploy) with good defaults built in.
- Adoption: make it the fastest option, migrate a pilot team with them, templates and docs, escape hatches.
- Treat it as a product: user research, feedback, adoption metrics, deprecation plan.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-C05 · Build caching
Q: Explain local vs remote build caching. What goes into a cache key, and how does caching go wrong?

Rubric:
- Content-addressed key: hash of inputs (source files, dependencies, toolchain, command, relevant env).
- Remote cache shares results across CI and developers.
- Correctness needs hermetic steps; an undeclared input gives stale or wrong hits.
- Risks: cache poisoning from untrusted writers (only CI writes to a trusted cache), size and eviction, timestamp-based keys.

Source: https://bazel.build/basics/hermeticity

### DX-C06 · Merge queues
Q: What problem does a merge queue solve? How does it work, and what are the trade-offs?

Rubric:
- Problem: two PRs pass separately but break main together (semantic conflict); "main is red".
- Queue tests each PR against main plus the PRs ahead of it, then merges.
- Batching for throughput; on failure, bisect the batch.
- Trade-offs: latency, CI cost, flaky tests stall the queue.

Source: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue

### DX-C07 · Monorepo vs polyrepo
Q: Monorepo or polyrepo: what are the developer experience trade-offs?

Rubric:
- Monorepo: atomic cross-cutting changes, one version of dependencies, shared tooling; needs build tooling, selective CI, code ownership.
- Polyrepo: independence and simple CI per repo; dependency drift, cross-repo changes are slow, duplicated tooling.
- The deciding factor is tooling investment, not the repo layout itself.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: Software Engineering at Google ch. 16 (https://abseil.io/resources/swe-book/html/toc.html)

### DX-C08 · Feature flags
Q: What kinds of feature flags are there, what does flag debt cost you, and how do you test code behind flags?

Rubric:
- Release, ops (kill switches), experiment, permission flags (Fowler's categories), with different lifetimes.
- Flag debt: combinatorial paths, dead code, surprise behavior; owners and expiry dates.
- Testing: default and new state of each flag, not every combination; flag state as test input.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://martinfowler.com/articles/feature-toggles.html

### DX-C09 · Progressive delivery
Q: Compare rolling, blue-green and canary deploys. What signals decide whether a canary proceeds, and what makes automated rollback trustworthy?

Rubric:
- Rolling: replace gradually; blue-green: switch traffic between two stacks; canary: small share first, compare.
- Signals: error rate, latency, saturation, business metrics; compare canary to baseline, not to an absolute.
- Trustworthy rollback: rollback is tested regularly, backward-compatible schema changes, fast and automatic, false-halt rate measured.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://sre.google/workbook/canarying-releases/

### DX-C10 · Inner loop and outer loop
Q: What is the inner loop and the outer loop of development? Where would you invest first, and why?

Rubric:
- Inner: edit, build, run, test locally (seconds matter). Outer: PR, CI, review, deploy (minutes to days).
- Invest where waiting is longest and most frequent; measure both.
- Interruptions break flow (DevEx: feedback loops and flow state).

### DX-C11 · Local dev environments
Q: How do you make local development environments reproducible? Compare containers, dev containers and cloud development environments.

Rubric:
- Pin toolchains and versions; one command to set up.
- Containers for services; dev containers for the toolchain; cloud dev environments for heavy or sensitive work.
- Trade-offs: speed of file sync, cost, offline work, parity with CI.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-C12 · GitOps
Q: What is GitOps, how does Argo CD reconcile state, and what happens on drift?

Rubric:
- Git is the source of truth for desired state; an agent in the cluster pulls and reconciles.
- Argo CD compares desired and live state, reports OutOfSync, syncs (manually or automatically), can self-heal.
- Benefits: audit trail, rollback by revert; challenges: secrets, ordering, multi-environment promotion.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-C13 · Rolling out AI coding tools
Q: How would you roll out Claude Code to 200 engineers, and how would you know whether it helped?

Rubric:
- Pilot cohort, then expand; shared conventions (CLAUDE.md, skills) and guardrails (permissions, sandboxing, secrets).
- Measure: developer surveys plus PR cycle time, review load, change failure rate; never lines of code.
- Watch for review burden and quality regressions; track cost.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-C14 · MCP and tools for agents
Q: What is the Model Context Protocol, and what makes a good tool for an agent?

Rubric:
- Open protocol: servers expose tools, resources and prompts; clients (Claude Code and others) connect over stdio or HTTP.
- Good tools: few and high level, clear names and descriptions, return what the agent needs (not raw dumps), useful errors, token-efficient.
- Test tools like APIs: schema contract tests, recorded responses.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

Source: https://www.anthropic.com/engineering/writing-tools-for-agents

## Coding

### DX-K01 · CI stats CLI (Easy)
Q: Write a CLI that reads a JSON file of pipeline runs (`[{"workflow": "test", "duration_s": 412, "status": "success"}, ...]`) and prints, per workflow, the run count, success rate, p50 and p90 duration. Add tests for the percentile function.

Rubric:
- `argparse`; clear exit codes; handles empty input.
- Percentile method stated (nearest rank or interpolation) and tested at edges.
- Output sorted and readable; a `--json` flag is a nice touch.

### DX-K02 · CODEOWNERS lookup (Easy)
Q: Given CODEOWNERS lines (pattern and owners) and a file path, return the owners. The last matching rule wins. Support `*`, `dir/` and `*.ext` patterns.

Rubric:
- Iterate rules, keep the last match.
- Correct directory semantics (`docs/` matches anything under docs).
- Tests for overlapping rules.

### DX-K03 · Cache key (Intermediate)
Q: Implement `cache_key(files, command, env, env_allowlist)` for a build step. Explain why using file modification times would be wrong.

Rubric:
- Hash sorted paths with file contents, the command, and only allowlisted env vars (sorted).
- Stable across machines and checkouts; mtimes change on checkout and do not reflect content.
- Include toolchain version.

### DX-K04 · Affected packages (Intermediate)
Q: Given a package dependency graph (`{package: [packages it depends on]}`) and changed packages, return all affected packages in an order safe to build.

Rubric:
- Reverse graph, BFS for dependents.
- Topological sort (Kahn's algorithm) restricted to affected packages.
- O(V + E).

### DX-K05 · Find a dependency cycle (Intermediate)
Q: Detect whether the package graph has a cycle and return one cycle as a path.

Rubric:
- DFS with three colors (unvisited, in progress, done); back edge means a cycle.
- Reconstruct the path from the recursion stack.

### DX-K06 · Merge queue bisection (Harder)
Q: A batch of PRs failed in the merge queue. Given `passes(prs) -> bool`, find the culprit with as few calls as possible. Then handle two culprits, and a flaky `passes`.

Rubric:
- Binary search over prefixes: O(log n) calls for one culprit (assuming failures are monotonic).
- Multiple culprits: repeat after removing the found one.
- Flaky oracle: rerun on disagreement, or require two failures.

### DX-K07 · A GitHub Actions workflow (Harder)
Q: Write a GitHub Actions workflow that runs tests in 4 shards with a matrix, caches dependencies keyed on the lockfile, uploads JUnit XML from every shard even on failure, and runs the E2E job only when files under `frontend/` change.

Rubric:
- `strategy.matrix.shard: [1, 2, 3, 4]` passed to the test command.
- `actions/setup-node` with `cache`, or `actions/cache` keyed on `hashFiles('**/package-lock.json')`.
- `actions/upload-artifact` with `if: always()` and a unique name per shard.
- Path filter (`on.pull_request.paths` or a changes job) for E2E.
- Least-privilege `permissions`.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

## Debugging

### DX-D01 · The cache that never hits
Q: The dependency cache never hits. Why?

```yaml
- uses: actions/cache@v4
  with:
    path: ~/.npm
    key: npm-${{ github.sha }}
```

Rubric:
- Key changes on every commit.
- Fix: `key: npm-${{ runner.os }}-${{ hashFiles('**/package-lock.json') }}` with `restore-keys: npm-${{ runner.os }}-`.
- Or `actions/setup-node` with `cache: npm`.

### DX-D02 · The slow Docker build
Q: Every CI build reinstalls all dependencies, even when only source files change. Why?

```dockerfile
FROM node:20
WORKDIR /app
COPY . .
RUN npm ci
CMD ["npm", "test"]
```

Rubric:
- `COPY . .` invalidates the layer cache on any change, so `npm ci` reruns.
- Fix: copy `package.json` and `package-lock.json`, run `npm ci`, then copy the rest.
- `.dockerignore` for `node_modules` and `.git`; multi-stage for small images; pin the base image.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-D03 · Works on my machine
Q: The build passes locally and fails in CI with a type error in a dependency. CI runs `npm install`. What is going on?

Rubric:
- `npm install` can resolve newer versions within semver ranges; local and CI differ.
- Fix: `npm ci` with a committed lockfile; pin Node via `.nvmrc` or `engines`; same container image locally and in CI.

### DX-D04 · Secrets for fork PRs
Q: PRs from forks can't read secrets, so someone switches the workflow to `pull_request_target` and checks out the PR's head to run tests. What is wrong?

Rubric:
- `pull_request_target` runs with the base repo's secrets and a write token; checking out and running fork code hands both to untrusted code ("pwn request").
- Fix: run untrusted code under `pull_request` with no secrets; do privileged steps in a separate workflow (`workflow_run`) that never executes PR code; least-privilege `permissions`.

### DX-D05 · Stale cache hit
Q: After someone changed `NODE_ENV` handling in CI, tests started passing on results that were clearly stale. Why?

Rubric:
- An input that affects the output (an env var) is not in the cache key; the step is not hermetic.
- Fix: declare it as an input (include in the key) or remove the dependency on it.
- Add a periodic uncached build to catch this class of bug.

### DX-D06 · More shards, slower build
Q: The team went from 4 to 16 test shards and total wall time went up. Why might that be?

Rubric:
- Fixed per-shard overhead (container start, checkout, dependency install) dominates.
- Waiting for runners (queue time) when capacity is limited.
- Imbalanced shards: one long test sets the floor.
- Measure each phase; cache dependencies; balance by duration; pick shard count from data.

## Scenarios

### DX-S01 · Finding the real problems
Q: You join as the first DevEx engineer. Everyone has opinions about what is slow. How do you find the top three problems in your first 30 days?

Rubric:
- Survey plus interviews plus system data (CI durations, queue times, PR review wait, deploy lead time).
- Map the developer journey; rank by impact times reach.
- Ship one quick win early; publish findings and a plan.

### DX-S02 · Nobody uses the golden path
Q: You built a golden path for new services and teams keep ignoring it. Why might that be, and what do you do?

Rubric:
- Ask why: missing their use case, slower than their way, poor docs, no migration help, not trusted.
- Fix the top reason; partner with one team; escape hatches; make the old way harder only after the new way is better.

### DX-S03 · CI costs doubled
Q: CI spending doubled in a quarter. How do you investigate and what levers do you have?

Rubric:
- Break down by repo, workflow, job, runner type; find the growth driver.
- Levers: caching, test selection, cancel superseded runs, right-size runners, spot or self-hosted runners, artifact retention.
- Protect feedback time while cutting cost.

### DX-S04 · Did AI tools help?
Q: Your VP asks whether the company is more productive since adopting AI coding tools. How do you answer?

Rubric:
- Define what productive means first; avoid lines of code and PR counts.
- Before and after with comparison groups; surveys plus PR cycle time, review time, change failure rate.
- Report confidence and confounders honestly.

### DX-S05 · Migrating 60 repos off a CI system
Q: You need to move 60 repos from one CI system to another. Plan it.

Rubric:
- Inventory and categorize pipelines; build reusable templates for the common patterns.
- Pilot, then waves; run both systems in parallel until parity; tooling to automate conversion.
- Deadline with support; track progress publicly.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

## System design

### DX-SD01 · Preview environments per PR
Q: Design ephemeral preview environments for every PR in a 30-service application.

Rubric:
- Deploy only changed services; route the rest to a shared baseline (header-based routing).
- Data: seeded snapshots, per-env databases or schemas.
- Lifecycle: create on PR, destroy on merge or after a TTL; cost limits.
- Secrets, DNS, and links posted back on the PR.

### DX-SD02 · Productivity metrics platform
Q: Design a platform that reports DORA metrics for 50 teams from Git, CI/CD and incident data.

Rubric:
- Event ingestion from webhooks (commits, PRs, deploys, incidents), normalized.
- Link deploys to commits and incidents to deploys.
- Team mapping from service ownership; team-level views only.
- Pair with surveys; explain caveats in the UI.

### DX-SD03 · New service in ten minutes
Q: Design "create a production-ready service in ten minutes": scaffolding, CI, deploy, observability.

Rubric:
- Template with CI, tests, Dockerfile, deploy manifests, dashboards, ownership metadata.
- One command or portal action creates the repo, pipelines and infrastructure.
- Keep templates updatable after creation (not copy and forget).
- Measure time to first deploy.

### DX-SD04 · Health-gated deploys
Q: Design a deploy system with progressive delivery and automatic rollback.

Rubric:
- Stages: canary, then percentages, then full; bake times.
- Health analysis comparing canary to baseline; thresholds per service.
- Automatic halt and rollback; manual override; audit trail.
- Test the gate itself: inject faults into a canary and measure catch rate and false halts.

### DX-SD05 · CI context for coding agents
Q: Design an MCP server that gives coding agents CI context: recent runs, failures, flaky tests.

Rubric:
- Tools at the right level (`get_failure`, `find_flaky_tests`), not raw log dumps.
- Provider abstraction (GitHub Actions, CircleCI).
- Auth, rate limits, caching.
- Tests: recorded API responses, schema contract tests, client compatibility.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-SD06 · CI runner fleet
Q: Design an autoscaling CI runner fleet for 500 engineers.

Rubric:
- Queue-driven autoscaling; warm pools for latency; ephemeral runners for isolation.
- Caches close to runners; image pre-baking.
- Cost: spot capacity with retry, scale to zero overnight.
- Metrics: queue time, utilization, cost per job.

## Your experience

Answer in about two minutes: situation, what you did, numbers, what changed, what you'd do differently. These are prompts: replace or add cards with the stories your own interviews keep asking for.

### DX-E01 · A tool people used
Q: Tell me about an internal tool or workflow you built that other engineers actually adopted.

Rubric:
- The problem in the users' words.
- How you got the first users and kept them.
- Adoption or time-saved evidence.
- What you'd do differently.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-E02 · Something nobody used
Q: Tell me about something you built that didn't get adopted. Why, and what did you learn?

Rubric:
- Honest diagnosis (wrong problem, too much friction, no champion).
- What you'd test earlier next time.
- How it changed how you start projects.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-E03 · Pitching a change to how engineering works
Q: Tell me about a time you proposed a change to how the engineering org works (a process, a team model, a platform). What happened?

Rubric:
- The case you made and the evidence.
- Who you had to convince and how.
- The outcome, including partial wins.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.

### DX-E04 · AI-assisted developer tooling
Q: How have you used Claude Code or other AI tooling to change how you or your team works? What worked and what didn't?

Rubric:
- A concrete example with the before and after.
- Where it was unreliable and how you guarded against that.
- How you'd roll it out to a wider team.

Story: your closest real example from `Resumes/master.md` (situation, what you did, the number). If you have none, say so plainly and explain how you'd approach it.
