# jobs.a16z.com reference (a16z-search)

Next.js App Router site. `robots.txt`: `User-Agent: * / Allow: /`. No auth. Verified 2026-11-10.

## Search: `GET https://jobs.a16z.com/?<params>`

| Param | Values | Notes |
|---|---|---|
| `q` (alias `titlePrefix`) | text | Any-word match over title/company; `title=` is ignored |
| `jobTypes` | `engineering`, ... | Repeatable |
| `locations` | `city:<geonames id>` e.g. `city:4140963` (Washington, DC) | `country:US` returns 0, so there is no country filter |
| `remoteOnly` / `hybridOrRemoteOnly` / `hybridOnly` | present = on | |
| `postedSince` | ISO-8601 duration `P14D` | |
| `sort` | `salary` (default recent) | |
| `markets`, `stages`, `companySizes`, `salaryMin`, `internshipOnly` | | Not exposed by the CLI |

Param names come from the client bundle's `useSearchParams` reader.

**Data:** the first 25 results are embedded in the RSC payload, which is the concatenation of every
`self.__next_f.push([1,"<js string>"])` chunk. Job objects are plain JSON: `{"id":"ats:…","ats_posting_id","title","apply_url","location","locations","remote","hybrid","workplace_type","employment_type","compensation_summary","posted_at","company_name","company_slug",…}`.
`description_html` is null in listings. `"total":N` gives the full match count.

**Pagination:** a Next.js server action `loadMorePublicJobs` (id in the bundle changes per deploy). Not used.

## Detail: `GET https://jobs.a16z.com/jobs/<company_slug>/<ats_posting_id>--<title-slug>`

- The title slug is required. Without it the page is a 200 shell with no posting.
- Description: server-rendered HTML inside `<div class="prose-job">`. Posted date: `<time dateTime="…">`.
- Title/company: `<title>{title} at {company} | Andreessen Horowitz</title>`. The RSC payload also carries the job object, plus "similar jobs", so match on `ats_posting_id`.
- `ats_posting_id` is the ATS's own id (an Ashby UUID, Greenhouse number, etc.).
