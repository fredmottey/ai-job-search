# Search Queries for Job Scraper

<!-- SETUP: Customize these queries based on your skills, target roles, and location -->

## Installed portal CLIs (primary for `/scrape`)

`/scrape` discovers every portal skill under `.agents/skills/*/SKILL.md` and runs its CLI first. Shipped country-agnostic CLIs include `linkedin-search` and `freehire-search`; Danish demos and any skill you add with `/add-portal` are included the same way. You do **not** need a matching `site:` line below for those CLIs to run.

The `site:` query templates in this file are the **WebSearch fallback** — for portals without a CLI, company career pages, or when a CLI fails.

**Language scope:** write every query category in every language listed in your CLAUDE.md Languages table (typically 1-2, sometimes more). A posting requiring a language you have *not* declared, as a job condition, is excluded before scoring; a posting requiring a *higher level* than you declared in a language you *do* work in is flagged for your own judgment, not excluded — see `04-job-evaluation.md`'s Language Gate, the single source of truth for this rule. Translate each category's keywords rather than machine-translating word-for-word (e.g. "Frontend Developer" -> "Desarrollador Frontend", not a literal word-for-word translation) if you work in more than one language.

## Search Sites

Primary (your market's job boards - scaffold one with `/add-portal`):
- **[YOUR_JOB_BOARD]** - your market's largest general job board
- **linkedin.com/jobs** - LinkedIn job listings (filter: [YOUR_COUNTRY] / [YOUR_CITY]); also covered by `linkedin-search` CLI
- **[YOUR_INDUSTRY_JOB_BOARD]** - a niche/industry board for your field (optional)
- **[YOUR_ADDITIONAL_JOB_BOARD]** - another major board for your market (optional)

Secondary (company career pages via Google):
- Direct Google searches with `site:` filters for known target companies
- `site:boards.greenhouse.io`, `site:jobs.lever.co`, `site:jobs.ashbyhq.com` - where most tech companies host their postings

## Portal CLI queries (this fork)

Fill in a few queries per portal you use. Set `enabled: false` in a portal's plan entry, or delete its section, to skip it. Keep each query's label unchanged across runs so the per-query stats from `tools/search_stats.py` add up, and prune queries that only return duplicates after a few runs.

### linkedin-search / freehire-search (CLI) - run on every /scrape

| Title query | LinkedIn (`-q`, with `-l "[YOUR_COUNTRY_OR_METRO]"` and optionally `--remote remote`) | freehire (`-q`) |
|---|---|---|
| [ROLE_FAMILY_1] | `"[JOB_TITLE_1]"`, `"[JOB_TITLE_2]"` | `title:"[JOB_TITLE_1]"` |
| [ROLE_FAMILY_2] | `"[JOB_TITLE_3]"` | `title:"[JOB_TITLE_3]"` |

### hn-hiring-search (CLI, optional)

Hacker News "Who is hiring?" monthly threads (`--source whoishiring`) and YC job ads. Run each with `--jobage 14`; add `-l "<comma-separated places>"` to filter by location text.

- `-q "[KEYWORD_1]"`, `-q "[KEYWORD_2]"`

### a16z-search (CLI, optional)

The a16z portfolio board. Its keyword search matches any word, so pass `--job-type <type> --jobage 14` and keep queries narrow (25 newest matches per query).

- `-q "[KEYWORD_1]" --job-type [engineering|product|design|...]`

### vc-boards-search (CLI, optional)

16 venture-capital portfolio boards in one call (about 30 s per query). `-q` is a title phrase. Run each with `--us --jobage 14` for US roles.

- `-q "[JOB_TITLE_1]"`, `-q "[JOB_TITLE_2]"`

### exa-search (CLI, optional, paid)

Semantic search over Greenhouse / Lever / Ashby / Workday posting pages, which finds roles that never reach LinkedIn. Needs your own `EXA_API_TOKEN` in `.env`; each query costs about $0.004. Write queries as plain-language role descriptions, not keyword lists, and **don't pass `--jobage`** (many ATS pages carry no date).

- `-q "[plain-language description of role 1]" -l "[Remote US or your metro]" -n 10`

### Company watchlist (freehire-search, CLI, optional)

Companies you want checked by name on every `/scrape`, even when their postings are older than the usual 14-day window. `--company` takes a comma-separated list of freehire slugs and ORs them; the title clause allows at most 5 OR terms.

```
--company "<slugs, comma-separated>" -q 'title:"[JOB_TITLE_1]" OR title:"[JOB_TITLE_2]"' --country [us] --jobage 30 -n 50
```

| Company | freehire slug(s) | Why it's on the list |
|---|---|---|
| [COMPANY] | `[slug]` | [reason] |

To find a slug: `search -q '<name>' --no-description -n 3` (the `company_slug` field), then confirm `--company <slug>` returns results.

## Query Categories

Queries are grouped by priority. Write **each category in every language from your Languages table** (see Language scope above). Combine each query with your location terms (e.g. your city, region, or metro area) where the site supports it.

**Organize by function, not job title.** The same underlying work carries different titles across companies and markets (a "Data Scientist" role at one employer may be posted as "Insights Analyst" or "Data Consultant" at another). Name each priority category after the function it covers, and list several plausible job titles as query variants within that category rather than betting an entire priority tier on one exact title string.

### Priority 1: [YOUR_PRIMARY_ROLE_TYPE]

These match your strongest and most desired career direction.

```
site:[YOUR_JOB_BOARD] "[YOUR_PRIMARY_JOB_TITLE_1]" [YOUR_CITY]
site:[YOUR_JOB_BOARD] "[YOUR_PRIMARY_JOB_TITLE_2]" [YOUR_CITY]
site:[YOUR_JOB_BOARD] "[YOUR_KEY_SKILL]" [YOUR_CITY]
site:linkedin.com/jobs "[YOUR_PRIMARY_JOB_TITLE_1]" [YOUR_COUNTRY]
```

### Priority 2: [YOUR_DOMAIN_EXPERTISE]

These match your domain expertise.

```
site:[YOUR_JOB_BOARD] [YOUR_DOMAIN_KEYWORD_1] [YOUR_CITY] OR [YOUR_REGION]
site:[YOUR_JOB_BOARD] [YOUR_DOMAIN_KEYWORD_2] [YOUR_COUNTRY]
site:linkedin.com/jobs [YOUR_DOMAIN_KEYWORD_1] [YOUR_CITY] [YOUR_COUNTRY]
```

### Priority 3: [YOUR_ADJACENT_ROLE_TYPE]

Adjacent roles you could pivot into.

```
site:[YOUR_JOB_BOARD] "[YOUR_ADJACENT_TITLE_1]" [YOUR_KEY_SKILL] [YOUR_CITY]
site:[YOUR_JOB_BOARD] "[YOUR_ADJACENT_TITLE_2]" [YOUR_KEY_SKILL] [YOUR_CITY]
```

### Priority 4: Broader Technical / Consulting

Wider net for general technical roles.

```
site:[YOUR_JOB_BOARD] [YOUR_KEY_SKILL] developer [YOUR_CITY]
site:linkedin.com/jobs "[YOUR_KEY_SKILL] developer" [YOUR_CITY]
site:[YOUR_JOB_BOARD] "technical consultant" [YOUR_DOMAIN] [YOUR_CITY]
```

## Location Filter

When evaluating results, verify the job location is within reasonable commute distance from your home. Define acceptable areas:
- [YOUR_CITY] and surrounding areas
- [ACCEPTABLE_AREA_1]
- [ACCEPTABLE_AREA_2]
- [BORDERLINE_AREA] (borderline - ~X min by transit)
- [TOO_FAR_AREA] (too far)

## Language Filter

Your working languages and levels are in CLAUDE.md's Languages table. When filtering scraped results, apply `04-job-evaluation.md`'s Language Gate: a posting requiring a language you haven't declared at all is excluded; a posting requiring a higher level than you declared in a language you do work in is not excluded, flag it clearly instead (see `job-scraper/SKILL.md`'s Step 3 "Quick Fit Assessment" for how the flag surfaces in `/scrape` output). Postings simply *written* in a language you don't work in, that don't require it on the job, are fine.

## Date Filter

Only include jobs posted within the last 14 days, or with an application deadline that has not yet passed. If a posting date cannot be determined, include it but flag as "date unknown".

## Adapting Queries

If the user specifies a focus area, select queries from the matching category and also generate 2-3 custom queries for that focus. For example:
- "/scrape [focus_area]" -> relevant category queries + custom focus-specific queries
