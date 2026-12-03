import {
  ATS_DOMAINS,
  cleanSnippet,
  daysAgoIso,
  exaPost,
  stripInvisible,
  toJobHit,
  writeError,
  CliError,
  type ExaResponse,
  type JobHit,
} from "../helpers.js"

export const PAGE_SIZE = 10

export interface SearchOpts {
  query: string
  location?: string
  jobage?: number
  ats: string[]
  mode: "lite" | "auto"
  snippets: boolean
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

/** The Exa /search request body for one CLI search. Exported for tests. */
export function buildBody(opts: SearchOpts): Record<string, unknown> {
  // Exa has no pagination: page N asks for N*10 results and keeps the last 10.
  // Each result above 10 is billed, so deep pages cost more.
  const numResults = Math.min(100, opts.page * PAGE_SIZE)
  const query = opts.location ? `${opts.query} job posting, ${opts.location}` : `${opts.query} job posting`
  const body: Record<string, unknown> = {
    query,
    type: opts.mode,
    numResults,
    includeDomains: opts.ats.flatMap((a) => ATS_DOMAINS[a]),
    userLocation: "US",
  }
  if (opts.jobage) body.startPublishedDate = daysAgoIso(opts.jobage)
  if (opts.snippets) {
    body.contents = {
      highlights: { query: "job location, remote or hybrid policy, salary range", maxCharacters: 300 },
    }
  }
  return body
}

function renderTable(hits: JobHit[]): string {
  if (hits.length === 0) return "No results."
  const header = "ATS".padEnd(10) + " " + "TITLE".padEnd(44) + " " + "COMPANY".padEnd(24) + " " + "LOCATION".padEnd(20) + " DATE"
  const rows = hits.map(
    (h) =>
      `${h.ats.padEnd(10)} ${h.title.slice(0, 44).padEnd(44)} ${(h.company || "—").slice(0, 24).padEnd(24)} ${(h.location || "—").slice(0, 20).padEnd(20)} ${h.date || "—"}`,
  )
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const res = await exaPost<ExaResponse>("/search", buildBody(opts))
    const raw = (res.results || []).slice((opts.page - 1) * PAGE_SIZE)
    const seen = new Set<string>()
    let hits: JobHit[] = []
    let dropped = 0
    for (const r of raw) {
      const hit = toJobHit(r)
      if (!hit || seen.has(hit.url)) {
        dropped++
        continue
      }
      seen.add(hit.url)
      hit.snippet = cleanSnippet(hit.snippet)
      hits.push(hit)
    }
    hits = stripInvisible(hits)
    if (opts.limit !== undefined) hits = hits.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(hits) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        hits
          .map(
            (h) =>
              `${h.title}\n  ${h.company || "—"} · ${h.location || "—"} · ${h.date || "—"} · ${h.ats}\n  ${h.url}` +
              (h.snippet ? `\n  ${h.snippet}` : ""),
          )
          .join("\n\n") + "\n",
      )
    } else {
      process.stdout.write(
        JSON.stringify(
          {
            meta: {
              count: hits.length,
              page: opts.page,
              dropped_non_postings: dropped,
              cost_dollars: res.costDollars?.total ?? null,
            },
            results: hits,
          },
          null,
          2,
        ) + "\n",
      )
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), e instanceof CliError ? e.code : "SEARCH_FAILED")
    return 1
  }
}
