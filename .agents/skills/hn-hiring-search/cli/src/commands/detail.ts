import {
  ALGOLIA, HN_ITEM, htmlToText, isoDate, isRemote, jsonFetch, parseHeader, parseJobStoryTitle,
  stripInvisible, writeError, type JobDetail,
} from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/** Accept a numeric HN item id or a news.ycombinator.com/item?id=<n> URL (no other host). */
export function normalizeId(input: string): string | null {
  const t = input.trim()
  if (/^\d{4,}$/.test(t)) return t
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`)
    if (!/^(news\.)?ycombinator\.com$/i.test(u.hostname) || u.pathname !== "/item") return null
    const id = u.searchParams.get("id")
    return id && /^\d{4,}$/.test(id) ? id : null
  } catch {
    return null
  }
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse an HN item id from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    const item = await jsonFetch<any>(`${ALGOLIA}/items/${id}`)
    if (!item) {
      writeError("Item not found", "NOT_FOUND")
      return 1
    }
    let job: JobDetail
    if (item.type === "comment") {
      const text = item.text ? htmlToText(item.text) : ""
      const head = parseHeader(text)
      // A comment whose parent is not the thread story is a reply, not a posting.
      const parent = item.parent_id && item.story_id && item.parent_id !== item.story_id
      job = {
        id, title: head.title, company: head.company, location: head.location,
        date: isoDate(item.created_at_i ?? item.created_at), url: HN_ITEM + id,
        source: "whoishiring", thread: null, remote: isRemote(text), snippet: null,
        description: (parent ? "[reply, not a top-level posting]\n" : "") + (text || "") || null,
        externalUrl: null,
      }
      if (!text) {
        writeError("Comment has no text (deleted or flagged)", "NOT_FOUND")
        return 1
      }
    } else if (item.type === "job" || item.type === "story") {
      const t = parseJobStoryTitle(item.title ?? "")
      const text = item.text ? htmlToText(item.text) : ""
      job = {
        id, title: t.title, company: t.company, location: null,
        date: isoDate(item.created_at_i ?? item.created_at), url: HN_ITEM + id,
        source: "yc-job", thread: null, remote: /\bremote\b/i.test(`${item.title} ${text.slice(0, 400)}`),
        snippet: null, description: text || null,
        externalUrl: typeof item.url === "string" && /^https?:\/\//.test(item.url) ? item.url : null,
      }
    } else {
      writeError(`Item ${id} is a ${item.type}, not a job posting`, "NOT_A_JOB")
      return 1
    }
    job = stripInvisible(job)
    if (opts.format === "plain") {
      const lines = [
        job.title ?? "(untitled)",
        `${job.company ?? "—"} · ${job.location ?? (job.remote ? "Remote" : "—")} · ${job.date ?? ""}`,
        "",
        job.description ?? "(no description - see externalUrl)",
        "",
        `URL: ${job.url}`,
        job.externalUrl ? `Posting: ${job.externalUrl}` : "",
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
