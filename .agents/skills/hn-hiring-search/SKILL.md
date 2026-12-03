---
name: hn-hiring-search
version: 1.0.0
description: >
  Use this skill to search Hacker News "Ask HN: Who is hiring?" monthly threads and
  the job ads YC-backed startups post on Hacker News (news.ycombinator.com/jobs).
  Covers startup and tech roles worldwide, mostly US and remote; postings are in
  English. Trigger phrases: Hacker News who's hiring, HN hiring thread, who is hiring
  this month, YC startup jobs, Y Combinator jobs, startup jobs on Hacker News, look up
  this HN job post.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/hn-hiring-search/cli/src/cli.ts *)
---

# Hacker News Who's Hiring + YC Jobs Search

Searches two public sources through the official **HN Algolia API**: no login, no API
key, no robots.txt restrictions, and **zero runtime dependencies** (just `bun`).

| `--source` | What it covers | Cadence |
|---|---|---|
| `whoishiring` | Top-level comments in the monthly "Ask HN: Who is hiring?" thread. Each comment is one company's posting, often several roles. | A new thread on the first weekday of each month; comments keep arriving for ~2 weeks |
| `yc` | HN job ads from YC companies ("Acme (YC W24) Is Hiring …"). This is the public YC feed: Work at a Startup itself needs a login. | A few a week |
| `all` (default) | Both of the above | |

## When to use this skill

- Search this month's (or a past month's) Who's Hiring thread by keyword
- Find recent YC startup job ads
- Read the full text of a specific HN job post

## Commands

```bash
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts search [flags]
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

| Flag | Meaning |
|---|---|
| `--query, -q <text>` | Server-side full-text keywords (exact words, typo tolerance off) |
| `--location, -l <list>` | Client-side filter: comma-separated alternatives matched in the posting header/snippet (`"remote (us),virginia,washington, dc"`) |
| `--source <src>` | `whoishiring` \| `yc` \| `all` (default) |
| `--month <YYYY-MM>` | Which monthly thread (default: latest) |
| `--jobage <days>` | Only postings created within N days |
| `--page <n>` | 1-indexed, 50 raw hits per page per source |
| `--limit, -n <n>` | Client-side cap |
| `--format` | `json` (default) \| `table` \| `plain` |

## Examples

```bash
# This month's thread: SDET / test infra / DevEx roles
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts search -q "SDET" --source whoishiring --format table
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts search -q "developer experience" -l "remote" --format table
# Last month's thread
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts search -q "test infrastructure" --month 2026-10 --format table
# Recent YC startup job ads only
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts search -q "platform" --source yc --jobage 30 --format table
# Postings in one metro area (example: Washington, DC)
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts search -q "engineer" -l "washington, dc,virginia,mclean,reston" --format table
# Full posting text
bun run .agents/skills/hn-hiring-search/cli/src/cli.ts detail 50343014 --format plain
```

## Output

| Format | Shape |
|---|---|
| `json` | `{ "meta": { count, page, thread, source }, "results": [{ id, title, company, location, date, url, source, thread, remote, snippet }] }` |
| `table` | ID \| Company \| Title \| Location \| Date |
| `plain` | One block per posting with URL and snippet |

`detail` adds `description` (full text) and `externalUrl` (the YC ad's own job page, when it has one).

## Notes

- **Header parsing is heuristic.** Who's Hiring posts follow `Company | Role | Location | Type | Salary | URL` loosely. `title`, `company` and `location` are `null` whenever the header doesn't fit, so always read `snippet` or run `detail` before judging a posting. One comment often lists several roles.
- **`url` is the HN item.** It is the posting itself. The employer's apply link sits in the text and is never followed automatically.
- **Monthly cadence:** each thread is open for the month. Inside `/scrape`, `--jobage 14` plus the seen-jobs dedupe means a posting is shown once. Use `--month` to look back.
- **`yc` without `--jobage` reaches back to 2012.** Always pass `--jobage` for that source.
- Data source details: `url-reference.md`.
