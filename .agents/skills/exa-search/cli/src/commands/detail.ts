import { atsInfo, cleanText, exaPost, splitTitle, prettySlug, stripInvisible, writeError, CliError, type ExaResponse } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/**
 * A search hit's id is its posting URL, so `detail` takes a URL. Only http(s)
 * URLs are accepted; anything else (a bare word, a file path) is rejected
 * rather than sent to Exa as a lookup.
 */
export function normalizeUrl(input: string): string | null {
  const t = input.trim()
  if (!/^https?:\/\//i.test(t)) return null
  try {
    const u = new URL(t)
    return `${u.origin}${u.pathname}`.replace(/\/$/, "")
  } catch {
    return null
  }
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const url = normalizeUrl(opts.id)
  if (!url) {
    writeError(`detail needs a posting URL (a search result's id or url), got "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    // maxAgeHours 24: a cached copy older than a day is re-fetched, so a
    // posting taken down since Exa last crawled it surfaces as NOT_FOUND
    // instead of returning stale text as if the job were open.
    const res = await exaPost<ExaResponse>("/contents", {
      urls: [url],
      text: { maxCharacters: 20000 },
      maxAgeHours: 24,
    })
    const status = res.statuses?.find((s) => s.status === "error")
    if (status) {
      const http = status.error?.httpStatusCode
      writeError(
        `Exa could not fetch the posting (${status.error?.tag ?? "error"}${http ? `, HTTP ${http}` : ""}) - it may be closed`,
        http === 404 || http === 410 ? "NOT_FOUND" : "DETAIL_FAILED",
      )
      return 1
    }
    const r = res.results?.[0]
    if (!r) {
      writeError("Exa returned no content for this URL", "NOT_FOUND")
      return 1
    }
    const info = atsInfo(url)
    // A closed Greenhouse/Lever/Ashby posting redirects to the company's board
    // index (seen live 2026-11-14: Natera's closed job returned "Jobs at Natera"
    // with every other opening). Report that as closed, never as the posting.
    const head = `${r.title ?? ""}\n${(r.text ?? "").slice(0, 300)}`
    if (info && /^(jobs|careers|open positions)\s*$|^#*\s*(jobs at|current openings at|open positions at)\b/im.test(head)) {
      writeError("The posting URL now redirects to the company's job board - the posting is likely closed", "LISTING_REDIRECT")
      return 1
    }
    const split = r.title ? splitTitle(r.title, info?.ats ?? "", info?.slug ?? "") : { title: "(untitled)", company: null }
    const job = stripInvisible({
      id: url,
      title: split.title,
      company: split.company || (info ? prettySlug(info.slug) : null),
      location: info?.location ?? null,
      date: r.publishedDate ? r.publishedDate.slice(0, 10) : null,
      url,
      ats: info?.ats ?? null,
      description: r.text ? cleanText(r.text) || null : null,
      cost_dollars: res.costDollars?.total ?? null,
    })

    if (opts.format === "plain") {
      const lines = [
        job.title,
        `${job.company || "—"} · ${job.location || "—"}${job.ats ? ` · ${job.ats}` : ""}`,
        "",
        job.description || "(no description)",
        "",
        `URL: ${job.url}`,
      ]
      process.stdout.write(lines.join("\n") + "\n")
    } else {
      process.stdout.write(JSON.stringify(job, null, 2) + "\n")
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), e instanceof CliError ? e.code : "DETAIL_FAILED")
    return 1
  }
}
