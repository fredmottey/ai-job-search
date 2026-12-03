---
name: exa-search
version: 1.0.0
description: >
  Use this skill to find US job postings (remote, or in a metro area you name)
  directly on applicant-tracking-system pages - Greenhouse, Lever,
  Ashby and Workday - through the Exa semantic search API, including roles that
  never reach LinkedIn; and to research an employer (company profile, size and
  funding, recent layoffs/funding news, engineering blog, employee reviews and
  work-life balance) before applying or interviewing. Trigger phrases: search
  Greenhouse/Lever/Ashby jobs, find jobs on company career pages, ATS job
  search, Exa job search, research this company, company health, is this
  company stable, layoffs at, work-life balance at, engineering culture at.
context: fork
enabled: true  # live-tested 2026-11-14; set to false to keep it installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/exa-search/cli/src/cli.ts *)
---

# Exa Search Skill

Exa is a paid semantic web-search API. It holds no job listings of its own; this skill
points it at the public posting pages of four applicant-tracking systems and parses each
result into the standard portal shape. The same CLI has a `company` command for employer
research. Zero runtime dependencies - it runs with just `bun`.

## Setup (required - every call is billed)

1. Create a key at the Exa dashboard (dashboard.exa.ai). New accounts get a monthly free
   credit, at the time of writing about $10.
2. Store it in the macOS Keychain and export it from your shell profile, so it never sits
   in a file in this repo:
   ```bash
   security add-generic-password -s exa-api -a "$USER" -w        # paste the key when prompted
   # in ~/.zshrc:
   export EXA_API_TOKEN="$(security find-generic-password -s exa-api -a "$USER" -w 2>/dev/null)"
   ```
3. The CLI reads the key **only** from `EXA_API_TOKEN` - there is no flag for it. Unset, it
   exits 1 with `MISSING_CREDENTIALS`.

**Cost** (Exa pay-as-you-go rates, checked 2026-11-14): a `lite` search is $4 per 1,000
requests for up to 10 results, plus $1 per 1,000 results above 10. `auto` is $7 per 1,000.
`--snippets` adds $1 per 1,000 pages. `detail` is $1 per 1,000 pages. One `company` lookup is
four `lite` searches with highlights, roughly $0.02. Each JSON response reports
`cost_dollars` from Exa's own accounting.

## When to use this skill

- Find postings on Greenhouse / Lever / Ashby / Workday that the job boards miss
- Read one of those postings in full (`detail`)
- Research an employer before ranking, applying or interviewing (`company`)

## Commands

### Search postings

```bash
bun run .agents/skills/exa-search/cli/src/cli.ts search -q "<role>" [flags]
```

- `--query` / `-q <text>` - **required.** Describe the role in plain language; Exa is semantic, so "staff SDET owning test infrastructure and CI" works better than a keyword list.
- `--location` / `-l <text>` - appended to the query text (`"Remote US"`, `"Washington, DC"`, `"Northern Virginia"`). Exa has no structured location filter, so check each hit's location before treating it as in-area.
- `--jobage <days>` - only pages Exa dates within N days. **Caution:** many ATS pages carry no published date, and Exa drops undated pages when this is set. Run without it and let `/scrape`'s dedup handle repeats; use it only to cut a noisy query.
- `--ats <list>` - comma list of `greenhouse`, `lever`, `ashby`, `workday`. Default: all four.
- `--mode lite|auto` - Exa search type. `lite` (default) is cheaper; `auto` searches deeper.
- `--snippets` - add a short location / remote / salary highlight per result (extra cost).
- `--page <n>` - page of 10. Exa has no paging: page N requests N×10 results and keeps the last 10, so later pages cost more.
- `--limit` / `-n <n>` - cap results emitted.
- `--format json|table|plain` - default `json`.

### Posting detail

```bash
bun run .agents/skills/exa-search/cli/src/cli.ts detail <url> [--format json|plain]
```

A search result's `id` is its posting URL. Exa re-fetches any copy older than 24 hours, so
a posting that has been taken down returns `NOT_FOUND`.

### Company research

```bash
bun run .agents/skills/exa-search/cli/src/cli.ts company "<name>" [--domain <host>] [--months <n>] [--format json|plain]
```

Runs four searches in parallel and returns:

| Section | What it answers | Feeds |
|---|---|---|
| `profile` | What the company does, founding year, headcount, HQ, funding (from Exa's company data when available) | fit evaluation, cover-letter research |
| `news` | Layoffs, funding rounds, acquisitions, revenue, leadership changes in the last `--months` (default 12) | Notion **Company Health** |
| `engineering` | Engineering-blog posts on testing, CI and developer experience (scoped to `--domain` when given) | interview prep, cover-letter specifics |
| `culture` | Employee-review and culture pages (the company's own domain excluded) | Notion **WLB** |

Pass `--domain` whenever you know the company's site: it sharpens the profile and
engineering searches and keeps the company's own marketing out of the culture section.
`meta.failed` lists any section whose search failed; the others still return.

When the results are kept, store them as `exa_leads` in `Companies/<company-slug>/research-cache.json`
(the Company Research Cache in `04-job-evaluation.md`; slug per the **Company folder naming** rule in
`documents/README.md`). Engineering posts from the company's own blog are also candidate sources for
that company's `research.md` and `Companies/_sources.md`; they are leads until read.

Each lookup appends one `company.research` event to the repo's `telemetry/events.jsonl`
(company, domain, sections ok/failed, lead counts, cost, duration; never lead text or URLs).
`CJ_TELEMETRY=0` turns it off. The `cj` relay forwards it to the "Company research (Exa)"
dashboard, `telemetry/grafana/company-research.json`.

**Results are leads, not sources.** Every item carries its URL. Under
`.claude/skills/job-application-assistant/09-web-research.md`, a snippet justifies fetching the
page; it never justifies putting a fact in a letter.

## Examples

```bash
# Remote US test-infrastructure roles across all four ATSs
bun run .agents/skills/exa-search/cli/src/cli.ts search -q "Staff SDET test infrastructure and CI" -l "Remote US" --format table

# Roles in one metro area (example: Washington, DC), Greenhouse and Ashby only
bun run .agents/skills/exa-search/cli/src/cli.ts search -q "senior software engineer in test, Playwright" -l "Washington, DC" --ats greenhouse,ashby --format table

# Developer productivity roles, with location/salary snippets
bun run .agents/skills/exa-search/cli/src/cli.ts search -q "developer productivity engineer, build and CI tooling" -l "Remote US" --snippets -n 10

# Full text of one posting
bun run .agents/skills/exa-search/cli/src/cli.ts detail https://job-boards.greenhouse.io/affirm/jobs/7727320003 --format plain

# Employer research before an interview
bun run .agents/skills/exa-search/cli/src/cli.ts company "Workiva" --domain workiva.com --format plain
```

## Output formats

| Format | Commands | Use |
|---|---|---|
| `json` | all | default; what `/scrape` consumes. `meta` carries `count`, `page`, `dropped_non_postings`, `cost_dollars` |
| `table` | search | quick scan in the terminal |
| `plain` | all | readable text, one block per result |

Search results: `id`, `title`, `company`, `location`, `date`, `url`, plus `ats` and `snippet`.
Missing values are `null`.

## Notes

- **Company** comes from the page title ("Job Application for X at Y" on Greenhouse, "Y - X" on Lever, "X @ Y" on Ashby); when the title names no company, the board's URL slug is used (`affirm` -> "Affirm"). Slugs are sometimes abbreviations, so check before writing to the tracker.
- **Location** is only parsed from Workday URLs (`/job/USA---Remote/...` -> `USA - Remote`). Greenhouse, Lever and Ashby put location in the page body: use `--snippets` or `detail`.
- Results that are not a single posting (board index pages, department pages, apply forms) are dropped and counted in `meta.dropped_non_postings`.
- Exa's index lags the live web, so expect more closed postings than from live board APIs. `detail`'s 24-hour freshness check catches most of them.
- The same posting often also turns up through LinkedIn or freehire. `/scrape`'s dedup (`tools/search_runner.py`) handles that; the Search Stats **Query quality** table then shows whether Exa queries find anything new.
- Errors go to stderr as `{ "error", "code" }`: `MISSING_CREDENTIALS`, `AUTH_FAILED`, `OUT_OF_CREDITS`, `RATE_LIMITED`, `BAD_REQUEST`, `NOT_FOUND`, `BAD_ARG`, `UNKNOWN_FLAG`.
- Queries carry role and company terms only - never the candidate's name or contact details.
