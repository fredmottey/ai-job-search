---
name: Alex Example
tagline: Senior Software Engineer · Internal Platforms, CI/CD, and Developer Tooling
contact: Columbus, OH (Eastern Time) · 555-0100 · alex@example.com · linkedin.com/in/alex-example
output: ../examples/sample-candidate/Companies/example-co/Alex_Example_Resume_ExampleCo_PlatformEngineer.pdf
---
<!-- FICTIONAL EXAMPLE. Posting: examples/sample-candidate/Companies/example-co/posting-platform-engineer.md -->

## Summary
Backend engineer with 8 years building services and the internal tooling around them, including a deploy pipeline 40 engineers ship through every day. Built and on call for an event-driven Go service handling about 2 million events a day. I like building the paved road that lets product teams ship without thinking about it.

## Experience
### Acme Logistics · Columbus, OH (hybrid) | Mar 2021 to Present
Senior Backend Engineer (Jan 2023 to Present) · Backend Engineer (Mar 2021 to Jan 2023)

#### Platform and developer tooling
- Built the team's deploy pipeline on GitHub Actions and Argo CD; 40 engineers ship through it, and median merge-to-production time went from about 50 minutes to about 15.
- Wrote a Python CLI that starts a seeded local stack with Docker Compose; new hires reach a first merged pull request in their first week instead of their third.
- Wrote the team's Claude Code skill for reviewing Postgres migrations before merge.

#### Services
- Designed and built the shipment-events service in Go (Kafka in, Postgres out), handling about 2 million events a day; on its on-call rotation since 2022.
- Made the carrier-webhook consumer idempotent with event-ID dedupe in the same transaction as the write; duplicate shipments in customer reports dropped to zero.
- Wrote the design doc that moved tracking reads to a read replica, approved by the architecture group.

#### Leadership
- Mentored three engineers through their first on-call rotations.

### Brightline Payments · Remote | Jun 2018 to Mar 2021
Software Engineer
- Added Pact contract tests between the payments API and its two biggest consumers; release-blocking integration bugs went from about one a month to none in the following two quarters.
- Built refund and dispute APIs in Python (Django REST Framework) on Postgres.

## Skills
**Platform:** GitHub Actions, Argo CD, Docker, Kubernetes, Terraform (small changes)
**Languages:** Go, Python, SQL, TypeScript
**Services and data:** Kafka, Postgres, Redis, REST, gRPC
**Observability:** Prometheus, Grafana, OpenTelemetry
**AI tooling:** Claude Code, Claude Code skills

## Education
### Ohio State University · B.S. Information Systems | 2018
