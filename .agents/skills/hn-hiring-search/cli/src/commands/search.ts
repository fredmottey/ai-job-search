import {
  ALGOLIA, HN_ITEM, htmlToText, isoDate, isRemote, jsonFetch, parseHeader, parseJobStoryTitle,
  snippet, stripInvisible, writeError, type JobResult,
} from "../helpers.js"

export interface SearchOpts {
  query?: string
  location?: string
  source: "whoishiring" | "yc" | "all"
  month?: string // YYYY-MM; default = latest thread
  jobage?: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

const PER_PAGE = 50

interface Thread { id: string; title: string; date: string | null }

/** Find the "Ask HN: Who is hiring?" thread for a month (YYYY-MM), or the latest one. */
export async function findThread(month?: string): Promise<Thread | null> {
  const url = `${ALGOLIA}/search_by_date?tags=story,author_whoishiring&hitsPerPage=40`
  const data = await jsonFetch<any>(url)
  const hits: any[] = (data?.hits ?? []).filter((h: any) => /^Ask HN: Who is hiring\?/i.test(h.title ?? ""))
  const pick = month
    ? hits.find((h) => (h.created_at ?? "").startsWith(month))
    : hits[0]
  return pick ? { id: String(pick.objectID), title: pick.title, date: isoDate(pick.created_at) } : null
}

function since(jobage?: number): number | null {
  return jobage && jobage > 0 ? Math.floor(Date.now() / 1000) - jobage * 86400 : null
}

/**
 * Keyword + age params shared by both sources. typoTolerance=false: Algolia's
 * default fuzzy matching turned "SDET" into 16 unrelated postings (1 real match).
 * Results are always newest-first (search_by_date), so a page never mixes a
 * 2013 ad in ahead of this month's.
 */
function applyQuery(p: URLSearchParams, opts: SearchOpts): void {
  if (opts.query) {
    p.set("query", opts.query)
    p.set("typoTolerance", "false")
  }
  const s = since(opts.jobage)
  if (s) p.set("numericFilters", `created_at_i>${s}`)
}

async function searchThread(opts: SearchOpts, thread: Thread): Promise<JobResult[]> {
  const p = new URLSearchParams({
    tags: `comment,story_${thread.id}`,
    hitsPerPage: String(PER_PAGE),
    page: String(opts.page - 1),
  })
  applyQuery(p, opts)
  const data = await jsonFetch<any>(`${ALGOLIA}/search_by_date?${p}`)
  const out: JobResult[] = []
  for (const h of data?.hits ?? []) {
    // Top-level comments only: replies are discussion, not postings.
    if (String(h.parent_id) !== thread.id || !h.comment_text) continue
    const text = htmlToText(h.comment_text)
    const head = parseHeader(text)
    out.push({
      id: String(h.objectID),
      title: head.title,
      company: head.company,
      location: head.location,
      date: isoDate(h.created_at),
      url: HN_ITEM + h.objectID,
      source: "whoishiring",
      thread: thread.title,
      remote: isRemote(text),
      snippet: snippet(text),
    })
  }
  return out
}

async function searchJobStories(opts: SearchOpts): Promise<JobResult[]> {
  const p = new URLSearchParams({ tags: "job", hitsPerPage: String(PER_PAGE), page: String(opts.page - 1) })
  applyQuery(p, opts)
  const data = await jsonFetch<any>(`${ALGOLIA}/search_by_date?${p}`)
  const out: JobResult[] = []
  for (const h of data?.hits ?? []) {
    if (!h.title) continue
    const t = parseJobStoryTitle(h.title)
    const body = h.story_text ? htmlToText(h.story_text) : ""
    out.push({
      id: String(h.objectID),
      title: t.title,
      company: t.company,
      location: null,
      date: isoDate(h.created_at),
      url: HN_ITEM + h.objectID,
      source: "yc-job",
      thread: null,
      remote: /\bremote\b/i.test(h.title + " " + body.slice(0, 400)),
      snippet: snippet(body || h.title),
    })
  }
  return out
}

/** Client-side location filter: comma-separated alternatives, matched case-insensitively. */
function matchesLocation(r: JobResult, loc?: string): boolean {
  if (!loc) return true
  const hay = `${r.location ?? ""} ${r.title ?? ""} ${r.snippet ?? ""}`.toLowerCase()
  return loc.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).some((alt) => hay.includes(alt))
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    let results: JobResult[] = []
    let threadTitle: string | null = null
    if (opts.source !== "yc") {
      const thread = await findThread(opts.month)
      if (!thread) {
        if (opts.source === "whoishiring" || opts.month) {
          writeError(`No "Who is hiring?" thread found${opts.month ? ` for ${opts.month}` : ""}`, "NO_THREAD")
          return 1
        }
      } else {
        threadTitle = thread.title
        results.push(...(await searchThread(opts, thread)))
      }
    }
    if (opts.source !== "whoishiring") results.push(...(await searchJobStories(opts)))

    results = results.filter((r) => matchesLocation(r, opts.location))
    if (opts.limit) results = results.slice(0, opts.limit)
    results = stripInvisible(results)

    if (opts.format === "table") {
      const rows = results.map((r) =>
        [r.id, (r.company ?? "—").slice(0, 24), (r.title ?? "—").slice(0, 44), (r.location ?? (r.remote ? "Remote" : "—")).slice(0, 30), r.date ?? "—"].join(" | "),
      )
      process.stdout.write(["ID | Company | Title | Location | Date", ...rows].join("\n") + "\n")
    } else if (opts.format === "plain") {
      for (const r of results) {
        process.stdout.write(`${r.company ?? "—"} — ${r.title ?? "—"} (${r.location ?? (r.remote ? "Remote" : "—")}) ${r.date ?? ""}\n  ${r.url}\n  ${r.snippet ?? ""}\n\n`)
      }
    } else {
      process.stdout.write(
        JSON.stringify({ meta: { count: results.length, page: opts.page, thread: threadTitle, source: opts.source }, results }, null, 2) + "\n",
      )
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "SEARCH_FAILED")
    return 1
  }
}
