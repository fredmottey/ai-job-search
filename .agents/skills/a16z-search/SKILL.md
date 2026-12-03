---
name: a16z-search
version: 1.0.0
description: >
  Use this skill to search the Andreessen Horowitz (a16z) portfolio job board,
  jobs.a16z.com - open roles at a16z-backed startups and scale-ups (OpenAI, Stripe,
  Anduril, Shield AI, Harvey, PlanetScale and hundreds more), mostly US and remote,
  postings in English. Trigger phrases: a16z jobs, Andreessen Horowitz portfolio jobs,
  jobs at a16z companies, venture-backed startup jobs, look up this a16z job posting.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/a16z-search/cli/src/cli.ts *)
---

# a16z Portfolio Jobs Search

Searches **jobs.a16z.com** from its public, server-rendered pages. robots.txt is
`Allow: /`, there's no login and no API key, and it has **zero runtime dependencies**
(just `bun`). The board aggregates the ATS postings (Ashby, Greenhouse, Lever, Workday)
of a16z portfolio companies.

## When to use this skill

- Find roles at a16z-backed companies by keyword, recency, remote mode or city
- Read a specific a16z board posting's full description

## Commands

```bash
bun run .agents/skills/a16z-search/cli/src/cli.ts search [flags]
bun run .agents/skills/a16z-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

| Flag | Meaning |
|---|---|
| `--query, -q <text>` | Board keyword search. Matches **any** word (not a phrase), so pair it with `--job-type engineering` |
| `--job-type <type>` | Board job type, e.g. `engineering` |
| `--remote <mode>` | `remote` \| `hybrid-or-remote` |
| `--location, -l <value>` | Board location value: `city:4140963` = Washington, DC. No country filter exists |
| `--jobage <days>` | Posted within N days (board `postedSince=P<N>D`, re-applied client-side) |
| `--page <n>` | Only `1` (the 25 newest matches; see Notes) |
| `--limit, -n <n>` | Client-side cap |
| `--format` | `json` (default) \| `table` \| `plain` |

## Examples

```bash
# DevEx / test-infra roles, remote, last 2 weeks
bun run .agents/skills/a16z-search/cli/src/cli.ts search -q "developer experience" --job-type engineering --remote remote --jobage 14 --format table
bun run .agents/skills/a16z-search/cli/src/cli.ts search -q "test infrastructure" --job-type engineering --jobage 14 --format table
# Engineering roles in one city (example: Washington, DC), hybrid or remote
bun run .agents/skills/a16z-search/cli/src/cli.ts search --job-type engineering --remote hybrid-or-remote -l "city:4140963" --format table
# Full posting (use the id from search, which includes the title slug)
bun run .agents/skills/a16z-search/cli/src/cli.ts detail planetscale/4463390009--ai-developer-experience-engineer --format plain
```

## Output

| Format | Shape |
|---|---|
| `json` | `{ "meta": { count, page, total }, "results": [{ id, title, company, location, date, url, workplaceType, employmentType, compensation, applyUrl }] }` |
| `table` | ID \| Company \| Title \| Location \| Mode \| Date |
| `plain` | One block per job with URL and compensation |

`detail` adds `description` (full text from the board's own copy of the posting).

## Notes

- **First page only (25 newest).** The board loads later pages through a Next.js server action, which this CLI deliberately doesn't call. `--page 2` errors rather than repeating page 1, so narrow the query instead. `meta.total` shows how many matched in all.
- **Keyword search is loose.** "developer experience" also matches "Customer Experience Analyst". Always add `--job-type engineering`, and expect `/scrape`'s quick fit check to drop the rest.
- **IDs carry the title slug** (`<company>/<posting_id>--<title-slug>`). A bare posting id returns an empty page, so `detail` refuses it.
- **No US filter.** `--remote remote` includes non-US remote roles, so judge the location from `location`.
- `applyUrl` is the company's ATS link from the board's data. It's recorded, never followed automatically.
- Endpoint and markup notes: `url-reference.md`.
