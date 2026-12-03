// Board adapters. Each returns normalized JobResult rows for one keyword query.
//
//   consider  - Sequoia, Bessemer, Lightspeed, Kleiner Perkins, GV, Battery, Bain Capital Ventures, NEA
//               (hosts in CONSIDER_HOSTS).
//               POST /api-boards/search-jobs with the anonymous session cookie + X-CSRF-Token the
//               board page itself issues (same as a browser's first visit; no login).
//               titlePrefix = exact phrase match on title. Server-side remote + postedSince filters.
//   getro     - Accel, Scale, General Catalyst, Insight, Revolution, Khosla, Redpoint (hosts in
//               GETRO_HOSTS). GET /jobs?q=&filter=<base64 JSON>; first 20 results are in
//               __NEXT_DATA__. api.getro.com is robots-disallowed, so it is never called.
//   greylock  - greylock.com/jobs/portfolio-jobs/. No server-side search or paging: the page embeds
//               the 60 newest jobs in its RSC payload; we filter those client-side.

import { cleanUrl, httpFetch, isoDate, jsonObjectsAt, looksUS, rscPayload } from "./helpers.js"

export const CONSIDER_HOSTS = {
  sequoia: "jobs.sequoiacap.com",
  bvp: "jobs.bvp.com",
  lsvp: "jobs.lsvp.com",
  kleiner: "jobs.kleinerperkins.com",
  gv: "jobs.gv.com",
  battery: "jobs.battery.com",
  bcv: "jobs.baincapitalventures.com",
  nea: "careers.nea.com",
} as const

export const GETRO_HOSTS = {
  accel: "jobs.accel.com",
  scalevp: "jobs.scalevp.com",
  generalcatalyst: "jobs.generalcatalyst.com",
  insight: "jobs.insightpartners.com",
  revolution: "jobs.revolution.com",
  khosla: "jobs.khoslaventures.com",
  redpoint: "careers.redpoint.com",
} as const

export type BoardName = keyof typeof CONSIDER_HOSTS | keyof typeof GETRO_HOSTS | "greylock"
export const BOARDS: BoardName[] = [...(Object.keys(CONSIDER_HOSTS) as BoardName[]), ...(Object.keys(GETRO_HOSTS) as BoardName[]), "greylock"]
const isConsider = (b: BoardName): b is keyof typeof CONSIDER_HOSTS => b in CONSIDER_HOSTS
const isGetro = (b: BoardName): b is keyof typeof GETRO_HOSTS => b in GETRO_HOSTS

export interface JobResult {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  board: BoardName
  workMode: string | null
  salary: string | null
  usLikely: boolean
}

export interface SearchParams {
  query?: string
  remote?: boolean
  jobage?: number
  us?: boolean
  limit: number
}

function money(min?: number | null, max?: number | null, cur = "USD", period = "year"): string | null {
  if (!min && !max) return null
  const f = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))
  return `${cur} ${min ? f(min) : "?"}–${max ? f(max) : "?"} / ${period}`
}

// ---------- Consider (Sequoia, Bessemer, Lightspeed) ----------

interface ConsiderSession { host: string; boardId: string; cookie: string; csrf: string }
const sessions = new Map<string, ConsiderSession>()

async function considerSession(host: string): Promise<ConsiderSession> {
  const cached = sessions.get(host)
  if (cached) return cached
  const page = await httpFetch(`https://${host}/jobs`, { headers: { Accept: "text/html" } })
  const csrf = page.text.match(/"csrfToken":"([^"]+)"/)?.[1]
  const boardId = page.text.match(/"fixedBoard":"([^"]+)"/)?.[1]
  if (!csrf || !boardId) throw new Error(`${host}: could not read board id / CSRF token from the board page (markup changed?)`)
  const cookie = page.cookies.map((c) => c.split(";")[0]).join("; ")
  const s = { host, boardId, cookie, csrf }
  sessions.set(host, s)
  return s
}

async function searchConsider(board: keyof typeof CONSIDER_HOSTS, p: SearchParams): Promise<JobResult[]> {
  const s = await considerSession(CONSIDER_HOSTS[board])
  const query: Record<string, unknown> = {}
  if (p.query) query.titlePrefix = p.query
  if (p.remote) query.remoteOnly = true
  if (p.jobage) query.postedSince = `P${p.jobage}D`
  const res = await httpFetch(`https://${s.host}/api-boards/search-jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Cookie: s.cookie, "X-CSRF-Token": s.csrf },
    body: JSON.stringify({ meta: { size: Math.min(Math.max(p.limit, 1), 100) }, board: { id: s.boardId, isParent: true }, query }),
  })
  const data = JSON.parse(res.text || "{}")
  if (Array.isArray(data.errors) && data.errors.length) throw new Error(`${board}: ${JSON.stringify(data.errors[0]).slice(0, 200)}`)
  return (data.jobs ?? []).map((j: any): JobResult => {
    const locs: string[] = [...(j.locations ?? []), ...(j.normalizedLocations ?? []).map((l: any) => l?.label ?? "")].filter(Boolean)
    const url = cleanUrl(j.url) ?? cleanUrl(j.applyUrl) ?? `https://${s.host}/jobs`
    return {
      id: `${board}:${j.companySlug ?? j.companyId}:${j.jobId}`,
      title: String(j.title ?? ""),
      company: j.companyName?.trim() || null,
      location: (j.locations ?? []).join(" · ") || null,
      date: isoDate(j.timeStamp),
      url,
      board,
      workMode: j.remote ? "remote" : j.hybrid ? "hybrid" : "onsite",
      salary: j.salary ? money(j.salary.minValue, j.salary.maxValue, j.salary.currency?.value, j.salary.period?.value) : null,
      usLikely: looksUS(locs),
    }
  })
}

// ---------- Getro (Accel, Scale, General Catalyst, ...) ----------

async function searchGetro(board: keyof typeof GETRO_HOSTS, p: SearchParams): Promise<JobResult[]> {
  const host = GETRO_HOSTS[board]
  const params = new URLSearchParams()
  if (p.query) params.set("q", p.query)
  const filter: Record<string, string[]> = {}
  if (p.remote) filter.work_mode = ["remote"]
  if (p.us) filter.searchable_locations = ["United States"]
  if (Object.keys(filter).length) params.set("filter", Buffer.from(JSON.stringify(filter)).toString("base64"))
  const res = await httpFetch(`https://${host}/jobs?${params}`, { headers: { Accept: "text/html" } })
  const m = res.text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
  if (!m) throw new Error(`${board}: __NEXT_DATA__ not found (markup changed?)`)
  const found: any[] = JSON.parse(m[1])?.props?.pageProps?.initialState?.jobs?.found ?? []
  return found.map((j): JobResult => {
    const org = j.organization ?? {}
    const locs: string[] = j.searchableLocations ?? j.locations ?? []
    return {
      id: `${board}:${org.slug}:${j.slug ?? j.id}`,
      title: String(j.title ?? ""),
      company: org.name?.trim() || null,
      location: (j.locations ?? []).join(" · ") || null,
      date: isoDate(j.createdAt),
      url: org.slug && j.slug ? `https://${host}/companies/${org.slug}/jobs/${j.slug}` : cleanUrl(j.url) ?? `https://${host}/jobs`,
      board,
      workMode: j.workMode ? String(j.workMode).replace("on_site", "onsite") : null,
      salary: j.compensationPublic
        ? money(j.compensationAmountMinCents ? j.compensationAmountMinCents / 100 : null, j.compensationAmountMaxCents ? j.compensationAmountMaxCents / 100 : null, j.compensationCurrency ?? "USD", String(j.compensationPeriod ?? "year").replace("period_not_defined", "year"))
        : null,
      usLikely: looksUS(locs),
    }
  })
}

// ---------- Greylock ----------

let greylockCache: any[] | null = null

async function greylockJobs(): Promise<any[]> {
  if (greylockCache) return greylockCache
  const res = await httpFetch("https://greylock.com/jobs/portfolio-jobs/", { headers: { Accept: "text/html" } })
  const objs = jsonObjectsAt(rscPayload(res.text), /\{"id":"[0-9a-f]{64}","title":/g)
  const seen = new Set<string>()
  greylockCache = objs.filter((o) => o && typeof o.title === "string" && o.companyName && !seen.has(o.id) && seen.add(o.id))
  return greylockCache
}

/** Title phrase match (Getro boards, Greylock): the query must appear in the title as a phrase,
 *  case- and punctuation-insensitive - the same semantics as the Consider boards' title search. */
export function titleMatches(title: string, query?: string): boolean {
  if (!query) return true
  const norm = (x: string) => ` ${x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `
  return norm(title).includes(norm(query))
}

async function searchGreylock(p: SearchParams): Promise<JobResult[]> {
  const jobs = await greylockJobs()
  return jobs
    .filter((j) => titleMatches(j.title, p.query))
    .filter((j) => !p.remote || j.workMode === "remote")
    .map((j): JobResult => {
      const locs: string[] = [...(j.locations ?? []), ...(j.normalizedLocations ?? [])]
      return {
        id: `greylock:${j.id.slice(0, 16)}`,
        title: j.title,
        company: j.companyName?.trim() || null,
        location: (j.locations ?? []).join(" · ") || null,
        date: isoDate(j.createdAt),
        url: cleanUrl(j.applyUrl) ?? `https://greylock.com/jobs/portfolio-jobs/?job=${j.id}`,
        board: "greylock",
        workMode: j.workMode ?? null,
        salary: j.salary ? money(j.salary.min, j.salary.max, j.salary.currency, String(j.salary.period ?? "year").toLowerCase()) : null,
        usLikely: looksUS(locs),
      }
    })
}

export async function searchBoard(board: BoardName, p: SearchParams): Promise<JobResult[]> {
  let rows: JobResult[]
  // Getro keyword search matches any word, ranked by relevance; keep titles holding the phrase.
  if (isGetro(board)) rows = (await searchGetro(board, p)).filter((r) => titleMatches(r.title, p.query))
  else if (isConsider(board)) rows = await searchConsider(board, p)
  else rows = await searchGreylock(p)
  if (p.jobage) {
    const cutoff = new Date(Date.now() - p.jobage * 86400000).toISOString().slice(0, 10)
    rows = rows.filter((r) => !r.date || r.date >= cutoff)
  }
  // Unknown location is kept (judged later from the posting) rather than silently dropped.
  if (p.us) rows = rows.filter((r) => r.usLikely || !r.location)
  return rows
}
