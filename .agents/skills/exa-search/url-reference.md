# Exa API reference (as used by exa-search)

Checked against the published OpenAPI docs on 2026-11-14 (docs.exa.ai/reference/search,
/reference/get-contents, /admin/pricing). The spec at exa.ai/docs/exa-spec.yaml is the source of truth.

## Auth

`POST https://api.exa.ai/<endpoint>` with header `x-api-key: <key>` (or `Authorization: Bearer <key>`).
The CLI reads the key from `EXA_API_TOKEN` only. Exa's own SDKs use `EXA_API_KEY`; the repo's
portal-skill contract names it `<SERVICE>_API_TOKEN`.

Error envelope: `{ "requestId", "error", "tag" }`. Status codes: 400 bad request, 401/403 auth,
402 out of credits, 429 rate limit, 5xx server. The CLI retries 429/5xx with backoff.

## POST /search

| Field | Used as | Notes |
|---|---|---|
| `query` | `-q` text + " job posting" + optional `, <location>` | required, non-empty |
| `type` | `--mode` | `lite` (default here) or `auto`. `lite` accepts only `query`, `category`, `numResults`, `contents.highlights`, `contents.text`, `userLocation`, `includeDomains`, `excludeDomains`, `startPublishedDate`, `endPublishedDate` and a few others; anything else is rejected |
| `numResults` | `page × 10` | 1-100, default 10. Results above 10 are billed |
| `includeDomains` | ATS hosts from `--ats` | hostnames, host+path, or `*.host`; use instead of `site:` |
| `excludeDomains` | company `culture` section | |
| `startPublishedDate` | `--jobage` | ISO 8601. Pages without a published date are excluded when set |
| `category` | `company` / `news` in the `company` command | `company` results can carry `entities[]` with structured company data |
| `userLocation` | always `"US"` | country hint |
| `contents.highlights` | `--snippets`, `company` | `{ query, maxCharacters }`; billed per page |

Response: `results[]` with `id` (the URL), `url`, `title`, `publishedDate`, `author`,
`highlights[]`, `text`, `entities[]`; plus `costDollars.total`, `requestId`, `warnings[]`.

`entities[].properties` (company): `name`, `foundedYear`, `description`, `workforce.total`,
`headquarters.{city,country}`, `financials.{revenueAnnual,fundingTotal,fundingLatestRound}`.

## POST /contents

`{ "urls": [url], "text": { "maxCharacters": 20000 }, "maxAgeHours": 24 }`

Response: `results[]` (same shape as search) and `statuses[]` of
`{ id, status: success|error, source: cached|crawled, error: { tag, httpStatusCode } }`.
A failed fetch shows up in `statuses`, not as an HTTP error, so the CLI checks it explicitly.

## ATS URL patterns (posting vs. not)

| ATS | Posting URL | Company | Location |
|---|---|---|---|
| Greenhouse | `job-boards[.eu].greenhouse.io/<co>/jobs/<digits>` (also `boards.greenhouse.io`) | title "Job Application for X at **Y**", else slug | body only |
| Lever | `jobs[.eu].lever.co/<co>/<uuid>` (not `/apply`) | title "**Y** - X" | body only |
| Ashby | `jobs.ashbyhq.com/<co>/<uuid>` | title "X @ **Y**" or "X - **Y**" | body only |
| Workday | `<co>.wd<N>.myworkdayjobs.com/[<lang>/]<site>/job/<loc>/<slug>_<req>` | host label | URL `<loc>` segment, `---` = " - " |

Anything else on those hosts (board root, department pages, apply forms) is dropped.

## Pricing (2026-11-14)

`lite` search $4/1k requests (≤10 results) + $1/1k extra results; `auto` $7/1k; highlights and
contents $1/1k pages each. Free tier: monthly credit, about $10.
