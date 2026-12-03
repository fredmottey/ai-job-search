import { BASE, htmlFetch, parseListing, stripInvisible, toResult, writeError, type JobResult } from "../helpers.js"

export interface SearchOpts {
  query?: string
  location?: string // board location value, e.g. "city:4140963" (Washington, DC)
  jobType?: string // board job type, e.g. "engineering"
  remote?: "remote" | "hybrid-or-remote"
  jobage?: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

export function buildSearchUrl(o: SearchOpts): string {
  const p = new URLSearchParams()
  if (o.query) p.set("q", o.query)
  if (o.jobType) p.set("jobTypes", o.jobType)
  if (o.location) p.set("locations", o.location)
  if (o.remote === "remote") p.set("remoteOnly", "true")
  if (o.remote === "hybrid-or-remote") p.set("hybridOrRemoteOnly", "true")
  if (o.jobage) p.set("postedSince", `P${o.jobage}D`)
  const qs = p.toString()
  return qs ? `${BASE}/?${qs}` : `${BASE}/`
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  if (opts.page !== 1) {
    writeError(
      "only --page 1 is available: later pages load through a client-side server action this CLI does not call. Narrow the search with --query/--jobage/--remote/--location instead",
      "PAGE_UNSUPPORTED",
    )
    return 1
  }
  try {
    const html = await htmlFetch(buildSearchUrl(opts))
    if (!html) {
      writeError("Board page not found", "NOT_FOUND")
      return 1
    }
    const { jobs, total } = parseListing(html)
    let results: JobResult[] = jobs.map(toResult)
    // The board sorts newest first, but embedded "related" jobs can trail the list;
    // re-apply the age window client-side so --jobage is a real filter.
    if (opts.jobage) {
      const cutoff = new Date(Date.now() - opts.jobage * 86400000).toISOString().slice(0, 10)
      results = results.filter((r) => !r.date || r.date >= cutoff)
    }
    results.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    if (opts.limit) results = results.slice(0, opts.limit)
    results = stripInvisible(results)

    if (opts.format === "table") {
      const rows = results.map((r) =>
        [r.id.slice(0, 40), (r.company ?? "—").slice(0, 20), r.title.slice(0, 46), (r.location ?? "—").slice(0, 32), r.workplaceType ?? "—", r.date ?? "—"].join(" | "),
      )
      process.stdout.write(["ID | Company | Title | Location | Mode | Date", ...rows].join("\n") + "\n")
    } else if (opts.format === "plain") {
      for (const r of results) {
        process.stdout.write(`${r.title} — ${r.company ?? "—"} (${r.location ?? "—"}; ${r.workplaceType ?? "—"}) ${r.date ?? ""}\n  ${r.url}\n${r.compensation ? `  ${r.compensation}\n` : ""}\n`)
      }
    } else {
      process.stdout.write(JSON.stringify({ meta: { count: results.length, page: 1, total }, results }, null, 2) + "\n")
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "SEARCH_FAILED")
    return 1
  }
}
