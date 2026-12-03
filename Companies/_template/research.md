# <Company>: engineering pain points research

Role: <title, requisition ID, link to posting-*.md>
Last updated: <date>

Working notes for the case study. Every pain point must come from the company or its engineers
speaking publicly: the engineering blog, talks, podcasts, employee articles or blogs, or official
company publications about its own engineering. No news, reviews, or guesses from job postings.

Before searching, check `Companies/_sources.md` for sources already found (and dead ends). Add every
new source there with the next S-ID, and cite S-IDs below.

## What the company does
A plain description of the product: who buys it, what it does for them, how it works at a high level
(inputs, decisions, outputs), and any regulation it operates under, each with a source. End with one
line on what this means for testing it (for example: probabilistic components, adversarial users,
data that can't be used in tests).

## Engineering at a glance
- **Engineering blog:** <url, or "none found">
- **GitHub org:** <url, or "none found">
- **Talks and podcasts:** one bullet per talk or episode, each with a link:
  - [<title>](<url>), <speaker>, <venue>, <date> (<S-ID>)
- **Size:** <engineering headcount if the company states it, with source>

## Engineering philosophy
Principles the company states about how it builds software, each with a source (S-ID or link).
Company voice preferred; label anything from news or postings.
- <principle, e.g. "you build it, you own it">: <one-line meaning>, <source>

## Engineering stack
Tag each item with its source type: (company-voice) or (posting). Postings are fine here, unlike for
pain points.
- **Languages:**
- **Cloud and infrastructure:**
- **CI/CD and test platforms:**
- **Testing practices and tools:**
- **Observability:**
- **AI tools in engineering:**

## Searches run
Queries already run, with the date, so later sessions don't repeat them.
- <date>: <query>

## Sources reviewed
Everything read, including sources that turned up nothing useful. Detail lives in `_sources.md`.
- <S-ID> <title>, <who and role>, <venue>, <date>, read: <full / takeaways / snippet / blocked>

## Pain points

### 1. <short name>
- **Who said it:** <name, role, team>
- **Where and when:** <talk, post, or article title>, <date>, <S-ID or link>
- **What they said:** "<short quote>" or a close paraphrase
- **What's still open:** whether they describe it as solved, in progress, or ongoing
- **Relevance to the role:** how it relates to the posting
- **Response from your role:** how someone in your target role would address this specific problem
  (for a test or quality role: how you'd test against the threat, the failure mode, the user
  behavior), not a generic process fix
- **Your related experience:** bullets from `Resumes/master.md`, or "none"

### 2. <short name>

### 3. <short name>

## Ranking for the case study
Which pain point to build the case study on (default one, in depth), and why: closest to the role,
strongest overlap with your experience, most recent sources. Note any company infrastructure or
processes the rollout section can build on (shared pipelines, test platforms, AI governance).

## Context (not pain points)
Background from news, earnings, or job postings that helps explain the pain points above.
Label each with its source and date.
