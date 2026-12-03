---
name: vc-boards-search
version: 1.1.0
description: >
  Use this skill to search 16 venture-capital portfolio job boards at once:
  Sequoia, Bessemer (BVP), Lightspeed, Kleiner Perkins, GV, Battery Ventures,
  Bain Capital Ventures, NEA, Accel, Scale Venture Partners, General Catalyst,
  Insight Partners, Revolution, Khosla Ventures, Redpoint and Greylock - open roles
  at VC-backed startups and scale-ups, mostly US, postings in English. Trigger
  phrases: Sequoia jobs, Kleiner Perkins jobs, GV jobs, General Catalyst jobs,
  Insight Partners jobs, Accel jobs, Greylock jobs, VC portfolio job boards,
  venture-backed startup jobs, look up this portfolio job posting.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/vc-boards-search/cli/src/cli.ts *)
---

# VC Portfolio Boards Search

Searches 16 VC portfolio job boards from their public pages and endpoints. Every
host's robots.txt was checked (2026-11-10; the 11 boards added 2026-11-12) and allows
the paths used. No login, no API
key, and **zero runtime dependencies** (just `bun`).

| Board | Platform | How it's searched |
|---|---|---|
| `sequoia`, `bvp`, `lsvp`, `kleiner`, `gv`, `battery` (Battery Ventures), `bcv` (Bain Capital Ventures), `nea` | Consider | The board's own JSON search (title phrase, remote, posted-since) |
| `accel`, `scalevp`, `generalcatalyst`, `insight`, `revolution` (DC-based), `khosla`, `redpoint` | Getro | The board's search page; first 20 relevance-ranked hits, then a title-phrase filter |
| `greylock` | custom | The 60 newest jobs embedded in the page, filtered by title phrase |

## When to use this skill

- Find SDET / test-infrastructure / developer-experience roles at VC-backed companies
- Read a posting's full description (Getro board page, or the Ashby / Greenhouse / Lever page the result links to)

## Commands

```bash
bun run .agents/skills/vc-boards-search/cli/src/cli.ts search [flags]
bun run .agents/skills/vc-boards-search/cli/src/cli.ts detail <posting url> [--format json|plain]
```

| Flag | Meaning |
|---|---|
| `--board, -b <name>` | a board name from the table above, or `all` (default `all`, run one after another; ~30 s for all 16) |
| `--query, -q <text>` | **Title phrase**, case- and punctuation-insensitive: `"test infrastructure"` matches "Software Engineer, Test Infrastructure" but not "Test & Infrastructure" |
| `--remote` | Remote roles only (Consider `remoteOnly`, Getro `work_mode`, Greylock `workMode`) |
| `--us` | Keep results whose locations look US-based. Results with **no** location are kept and judged later |
| `--jobage <days>` | Posted within N days (Consider `postedSince`, client-side everywhere) |
| `--page <n>` | Only `1` (see Notes) |
| `--limit, -n <n>` | Cap per board and overall (default 25 per board) |
| `--format` | `json` (default) \| `table` \| `plain` |

## Examples

```bash
# The /scrape query set: every board, US, last 2 weeks
bun run .agents/skills/vc-boards-search/cli/src/cli.ts search -q "test infrastructure" --us --jobage 14 --format table
bun run .agents/skills/vc-boards-search/cli/src/cli.ts search -q "SDET" --us --jobage 14 --format table
bun run .agents/skills/vc-boards-search/cli/src/cli.ts search -q "engineer in test" --us --jobage 14 --format table
# One board, remote only; or the DC-based Revolution board
bun run .agents/skills/vc-boards-search/cli/src/cli.ts search -b revolution --us --jobage 14 --format table
bun run .agents/skills/vc-boards-search/cli/src/cli.ts search -b sequoia -q "developer experience" --remote --format table
# Full posting (the url field from search)
bun run .agents/skills/vc-boards-search/cli/src/cli.ts detail https://jobs.accel.com/companies/forescout/jobs/98242707-sdet --format plain
```

## Output

| Format | Shape |
|---|---|
| `json` | `{ "meta": { count, page, boards, errors }, "results": [{ id, title, company, location, date, url, board, workMode, salary, usLikely }] }` |
| `table` | Board \| Company \| Title \| Location \| Mode \| Date |
| `plain` | One block per job with URL and salary |

`detail` returns `{ url, title, company, location, date, description, source }`.
`meta.errors` lists boards that failed; the others still return (exit 0 unless all fail).

## Notes

- **Coverage limits (by design, no deep paging):**
  - **Getro boards** (Accel, Scale, General Catalyst, Insight, Revolution, Khosla, Redpoint) return only their first 20 relevance-ranked hits per query, so keep queries narrow.
  - **Greylock** only exposes its **60 newest jobs (about 5 days)** of ~1,900; there is no server-side search. Run it often (every scrape), or it misses jobs.
  - **Consider boards** return up to `--limit` per query (max 100).
- **`url` is the company's ATS posting** for Consider boards and Greylock, and the Getro board page for Getro boards. `detail` reads Getro board pages and Ashby, Greenhouse and Lever postings; anything else (Workday, company sites) returns `UNSUPPORTED_URL`, so fall back to WebFetch. Tracking params (`utm_*`, `gh_src`, `lever-source`) are stripped.
- **Getro's `workMode` is unreliable.** Getro defaults it to `onsite`, and some jobs have empty locations (e.g. "Senior SDET - Data [Remote-US]"). Read the title and description.
- **Cross-board duplicates:** the same company+title from several boards is shown once. The same posting listed under two company names (e.g. an acquired company) is not caught here; `/scrape`'s dedup handles exact URL repeats.
- `--page 2` errors with `PAGE_UNSUPPORTED` rather than repeating page 1.
- Endpoint details: `url-reference.md`.
