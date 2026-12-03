import { BOARDS, searchBoard, type BoardName, type JobResult } from "../boards.js"
import { stripInvisible, writeError } from "../helpers.js"

export interface SearchOpts {
  board: BoardName | "all"
  query?: string
  remote: boolean
  us: boolean
  jobage?: number
  limit?: number
  format: "json" | "table" | "plain"
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  const boards = opts.board === "all" ? BOARDS : [opts.board]
  const results: JobResult[] = []
  const errors: { board: string; error: string }[] = []
  // Sequential on purpose: one request at a time per run keeps volume polite.
  for (const b of boards) {
    try {
      results.push(...(await searchBoard(b, { query: opts.query, remote: opts.remote, us: opts.us, jobage: opts.jobage, limit: opts.limit ?? 25 })))
    } catch (e) {
      errors.push({ board: b, error: e instanceof Error ? e.message : String(e) })
    }
  }
  if (errors.length === boards.length) {
    writeError(errors.map((e) => `${e.board}: ${e.error}`).join("; "), "SEARCH_FAILED")
    return 1
  }
  // The same posting often appears on several VC boards (co-investors) - keep one.
  const seen = new Set<string>()
  let rows = results.filter((r) => {
    const k = `${(r.company ?? "").toLowerCase()}|${r.title.toLowerCase()}`
    return !seen.has(k) && !!seen.add(k)
  })
  rows.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
  if (opts.limit) rows = rows.slice(0, opts.limit)
  rows = stripInvisible(rows)

  if (opts.format === "table") {
    const lines = rows.map((r) => [r.board, (r.company ?? "—").slice(0, 20), r.title.slice(0, 48), (r.location ?? "—").slice(0, 30), r.workMode ?? "—", r.date ?? "—"].join(" | "))
    process.stdout.write(["Board | Company | Title | Location | Mode | Date", ...lines].join("\n") + "\n")
    for (const e of errors) process.stderr.write(JSON.stringify({ warning: `${e.board} failed: ${e.error}`, code: "BOARD_FAILED" }) + "\n")
  } else if (opts.format === "plain") {
    for (const r of rows) process.stdout.write(`${r.title} — ${r.company ?? "—"} [${r.board}] (${r.location ?? "—"}; ${r.workMode ?? "—"}) ${r.date ?? ""}\n  ${r.url}\n${r.salary ? `  ${r.salary}\n` : ""}\n`)
  } else {
    process.stdout.write(JSON.stringify({ meta: { count: rows.length, page: 1, boards, errors }, results: rows }, null, 2) + "\n")
  }
  return 0
}
