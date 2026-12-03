# Master resume: every approved bullet and fact

<!-- FICTIONAL EXAMPLE. Alex Example and every employer and number below are made up. -->

This is the source of truth for what can go on a resume. Each tailored version in `versions/`
picks and rewords from here. Anything that is not in this file needs Alex's confirmation first.
When Alex approves a new fact or a new wording, add it here too.

Not rendered. This file is reference only.

## Header

- Name: Alex Example
- Contact: Columbus, OH (Eastern Time) · 555-0100 · alex@example.com · linkedin.com/in/alex-example

### Taglines used so far
- Senior Backend Engineer · Event-Driven Services, Postgres, and Platform Tooling (general backend)
- Senior Software Engineer · Internal Platforms, CI/CD, and Developer Tooling (Example Co, Platform Engineer)

### Summaries used so far
- General backend: Backend engineer with 8 years building event-driven services in Go and Python, from payment flows to shipment tracking. Comfortable owning a service from design doc to on-call.
- Platform: Backend engineer with 8 years building services and the internal tooling around them, including a deploy pipeline 40 engineers ship through every day.

### Summary wording preferences
- Say "services" not "microservices".
- End with what Alex likes to build, in present tense; employer work in past tense.

## Acme Logistics · Columbus, OH (hybrid) · Mar 2021 to Present
Senior Backend Engineer (Jan 2023 to Present) · Backend Engineer (Mar 2021 to Jan 2023)
Context: Acme Logistics runs shipment tracking for mid-size retailers; about 60 engineers; about 2 million tracking events a day.

### Services
- Designed and built the shipment-events service in Go (Kafka in, Postgres out), handling about 2 million events a day.
- Made the carrier-webhook consumer idempotent with event-ID dedupe in the same transaction as the write; duplicate shipments in customer reports dropped to zero.
- Detail: on the on-call rotation for the events service since 2022 (one week in six).

### Platform and tooling
- Built the team's deploy pipeline on GitHub Actions and Argo CD; 40 engineers ship through it, and median merge-to-production time went from about 50 minutes to about 15.
- Wrote a Python CLI that spins up a seeded local stack with Docker Compose; new hires reach a first merged pull request in their first week instead of their third.
- Uses Claude Code daily; wrote the team's Claude Code skill for generating Postgres migration reviews.

### Leadership
- Mentored three engineers through their first on-call rotations.
- Wrote the design doc that moved tracking reads to a read replica; reviewed and approved by the architecture group.

## Brightline Payments · Remote · Software Engineer · Jun 2018 to Mar 2021
- Built refund and dispute APIs in Python (Django REST Framework) on Postgres.
- Added contract tests (Pact) between the payments API and its two biggest consumers; release-blocking integration bugs went from about one a month to none in the following two quarters.

## Projects
- Home lab: a three-node K3s cluster with Argo CD, used to try out platform tooling.

## Skills (full pool)
- Languages: Go, Python, SQL, TypeScript (working familiarity)
- Services and data: Kafka, Postgres, Redis, REST, gRPC
- Platform: GitHub Actions, Argo CD, Docker, Kubernetes, Terraform (reading and small changes only)
- Observability: Prometheus, Grafana, OpenTelemetry traces
- AI tooling: Claude Code, Claude Code skills

## Education
- B.S. Information Systems, Ohio State University · 2018

## Do not claim (unless Alex confirms otherwise)
- No Java or Kotlin.
- Terraform: reading and small changes only; never "built infrastructure with Terraform".
- No AWS beyond S3 and SQS; main cloud is GCP.
- Not a people manager. Mentoring as an IC only.
- No Bazel or monorepo build-system ownership.
