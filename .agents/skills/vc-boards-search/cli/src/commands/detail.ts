import { GETRO_HOSTS } from "../boards.js"
import { htmlToText, httpFetch, isoDate, jsonObjectsAt, stripInvisible, writeError } from "../helpers.js"

export interface DetailOpts {
  url: string
  format: "json" | "plain"
}

export interface Detail {
  url: string
  title: string | null
  company: string | null
  location: string | null
  date: string | null
  description: string | null
  source: "getro" | "ashby" | "greenhouse" | "lever"
}

/** Which posting hosts `detail` can read. Search results point at one of these. */
export function sourceFor(input: string): { url: URL; source: Detail["source"] } | null {
  let u: URL
  try {
    u = new URL(input.trim())
  } catch {
    return null
  }
  if (u.protocol !== "https:") return null
  const h = u.hostname.toLowerCase()
  if ((Object.values(GETRO_HOSTS) as string[]).includes(h) && /^\/companies\/[^/]+\/jobs\/[^/]+/.test(u.pathname)) return { url: u, source: "getro" }
  if (h === "jobs.ashbyhq.com") return { url: u, source: "ashby" }
  if (h === "boards.greenhouse.io" || h === "job-boards.greenhouse.io") return { url: u, source: "greenhouse" }
  if (h === "jobs.lever.co") return { url: u, source: "lever" }
  return null
}

function stripChrome(html: string): string {
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html
  return body.replace(/<(nav|header|footer|form|button|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ")
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const src = sourceFor(opts.url)
  if (!src) {
    writeError(
      `detail takes a posting URL from search results on a Getro board's /companies/<org>/jobs/... page (jobs.accel.com, jobs.scalevp.com, ...), jobs.ashbyhq.com, boards/job-boards.greenhouse.io or jobs.lever.co; got "${opts.url}". For other ATS hosts use WebFetch.`,
      "UNSUPPORTED_URL",
    )
    return 1
  }
  try {
    const res = await httpFetch(src.url.toString(), { headers: { Accept: "text/html" } })
    if (!res.text) {
      writeError("Posting not found (it may be closed)", "NOT_FOUND")
      return 1
    }
    const html = res.text
    let d: Detail = { url: src.url.toString(), title: null, company: null, location: null, date: null, description: null, source: src.source }
    if (src.source === "getro") {
      const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
      const cj = m ? JSON.parse(m[1])?.props?.pageProps?.initialState?.jobs?.currentJob : null
      if (cj) {
        d = { ...d, title: cj.title ?? null, company: cj.organization?.name?.trim() || null, location: (cj.locations ?? []).map((l: any) => (typeof l === "string" ? l : l?.name ?? l?.label ?? "")).filter(Boolean).join(" · ") || null, date: isoDate(cj.postedAt), description: cj.description ? htmlToText(cj.description) : null }
        if (cj.closedAt || cj.status === "closed") d.description = `[CLOSED on the board]\n${d.description ?? ""}`
      }
    } else if (src.source === "ashby") {
      const app = jsonObjectsAt(html, /(?<=window\.__appData = )\{/g)[0]
      const p = app?.posting
      if (!p) {
        writeError("Ashby page has no posting (closed or unlisted)", "NOT_FOUND")
        return 1
      }
      d = { ...d, title: p.title?.trim() ?? null, company: app.organization?.name ?? null, location: p.locationName ?? null, date: isoDate(p.publishedDate), description: p.descriptionHtml ? htmlToText(p.descriptionHtml) : null }
    } else {
      d.title = htmlToText(html.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i)?.[1] ?? "") || null
      d.description = htmlToText(stripChrome(html)) || null
    }
    if (!d.description) {
      writeError("No description found on the posting page (markup changed or JS-only page) - fall back to WebFetch", "PARSE_FAILED")
      return 1
    }
    d = stripInvisible(d)
    if (opts.format === "plain") {
      process.stdout.write([d.title ?? "(untitled)", `${d.company ?? "—"} · ${d.location ?? "—"}${d.date ? ` · ${d.date}` : ""}`, "", d.description, "", `URL: ${d.url}`].join("\n") + "\n")
    } else {
      process.stdout.write(JSON.stringify(d, null, 2) + "\n")
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "DETAIL_FAILED")
    return 1
  }
}
