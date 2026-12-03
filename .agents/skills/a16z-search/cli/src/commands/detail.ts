import { BASE, extractDivContent, htmlFetch, htmlToText, parseListing, stripInvisible, toResult, writeError, type JobDetail } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/**
 * Accept "<company_slug>/<posting_id>--<title-slug>" (the search result id) or a jobs.a16z.com
 * /jobs/<company_slug>/<posting_id>[--slug] URL. Any other host is rejected.
 * Returns the board path to fetch.
 */
export function normalizeId(input: string): string | null {
  const t = input.trim()
  const bare = t.match(/^([a-z0-9-]+)\/([A-Za-z0-9-]{6,}?)(--[a-z0-9-]*)?$/)
  if (bare) return `/jobs/${bare[1]}/${bare[2]}${bare[3] ?? ""}`
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`)
    if (u.hostname !== "jobs.a16z.com") return null
    const m = u.pathname.match(/^\/jobs\/([a-z0-9-]+)\/([A-Za-z0-9-]{6,}?(?:--[a-z0-9-]*)?)\/?$/)
    return m ? `/jobs/${m[1]}/${m[2]}` : null
  } catch {
    return null
  }
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const path = normalizeId(opts.id)
  if (!path) {
    writeError(`Could not parse an a16z job id from "${opts.id}" (expected <company_slug>/<posting_id> or a jobs.a16z.com/jobs/... URL)`, "BAD_ID")
    return 1
  }
  try {
    const html = await htmlFetch(BASE + path)
    if (!html) {
      writeError("Job not found (posting may be closed)", "NOT_FOUND")
      return 1
    }
    const postingId = path.split("/")[3].split("--")[0]
    // The page's RSC payload carries this job's object (plus "similar jobs"); pick ours.
    const raw = parseListing(html).jobs.find((j) => (j.ats_posting_id || j.id.replace(/^ats:/, "")) === postingId)
    const titleTag = html.match(/<title>([^<]*?) at ([^<|]*?) \| Andreessen Horowitz<\/title>/)
    const descHtml = extractDivContent(html, "prose-job")
    const posted = html.match(/<time dateTime="([^"]+)"/)
    const base = raw
      ? toResult(raw)
      : {
          id: path.replace(/^\/jobs\//, "").split("--")[0],
          title: titleTag ? titleTag[1] : "(untitled)",
          company: titleTag ? titleTag[2].trim() : null,
          location: null,
          date: posted ? posted[1].slice(0, 10) : null,
          url: BASE + path,
          workplaceType: null,
          employmentType: null,
          compensation: null,
          applyUrl: null,
        }
    if (!descHtml) {
      writeError(
        "Page did not contain a job description - pass the full id from search (<company>/<posting_id>--<title-slug>); a bare posting id returns an empty page",
        "PARSE_FAILED",
      )
      return 1
    }
    const job: JobDetail = stripInvisible({ ...base, url: BASE + path, description: descHtml ? htmlToText(descHtml) || null : null })

    if (opts.format === "plain") {
      const lines = [
        job.title,
        `${job.company ?? "—"} · ${job.location ?? "—"} · ${job.workplaceType ?? "—"}`,
        job.employmentType ? `Employment: ${job.employmentType}` : "",
        job.compensation ? `Compensation: ${job.compensation}` : "",
        job.date ? `Posted: ${job.date}` : "",
        "",
        job.description ?? "(no description)",
        "",
        `URL: ${job.url}`,
        job.applyUrl ? `Apply: ${job.applyUrl}` : "",
      ].filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== ""))
      process.stdout.write(lines.join("\n") + "\n")
    } else {
      process.stdout.write(JSON.stringify(job, null, 2) + "\n")
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "DETAIL_FAILED")
    return 1
  }
}
