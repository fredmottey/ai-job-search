#!/usr/bin/env bun
// Self-contained CLI for 16 VC portfolio job boards (Consider, Getro and Greylock
// adapters; see boards.ts). Public pages/endpoints only (robots.txt
// checked per host - see url-reference.md). Zero runtime dependencies.

import { BOARDS, type BoardName } from "./boards.js"
import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail } from "./commands/detail.js"

interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  const alias: Record<string, string> = { q: "query", n: "limit", b: "board" }
  const boolFlags = new Set(["remote", "us", "help", "h"])
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("-")) {
      const key = alias[a.replace(/^-+/, "")] ?? a.replace(/^-+/, "")
      const next = argv[i + 1]
      if (boolFlags.has(key) || next === undefined || next.startsWith("-")) flags[key] = true
      else {
        flags[key] = next
        i++
      }
    } else (flags._ as string[]).push(a)
  }
  return flags
}

const HELP = `vc-boards-cli — search VC portfolio job boards
  Consider: sequoia bvp lsvp kleiner gv battery bcv nea
  Getro:    accel scalevp generalcatalyst insight revolution khosla redpoint
  Custom:   greylock

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <posting url> [--format json|plain]

SEARCH FLAGS
  --board, -b <name>   One board name above, or all (default all)
  --query, -q <text>   Title phrase. Consider: board title search; Getro: board keyword
                       search then title-phrase filter; Greylock: title-phrase filter.
  --remote             Remote roles only.
  --us                 Keep only results whose locations look US-based (or US remote).
  --jobage <days>      Posted within N days (board filter where available, re-applied client-side).
  --page <n>           Only 1 is supported (see SKILL.md).
  --limit, -n <n>      Cap results per board and overall (default 25 per board).
  --format <fmt>       json (default) | table | plain.

DETAIL
  Accepts a Getro board /companies/<org>/jobs/... URL or an ATS URL on jobs.ashbyhq.com,
  boards/job-boards.greenhouse.io or jobs.lever.co (the url field of search results).

EXAMPLES
  bun run src/cli.ts search -q "test infrastructure" --jobage 14 --us --format table
  bun run src/cli.ts search -b sequoia -q "developer experience" --remote --format table
  bun run src/cli.ts detail https://jobs.ashbyhq.com/<company>/<uuid> --format plain
`

const KNOWN_FLAGS: Record<string, Set<string>> = {
  search: new Set(["board", "query", "remote", "us", "jobage", "page", "limit", "format", "help", "h"]),
  detail: new Set(["format", "help", "h"]),
}

function bad(error: string, code = "BAD_ARG"): number {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
  return 1
}

function intFlag(name: string, raw: string | boolean | string[] | undefined): number | null | undefined {
  if (raw === undefined) return undefined
  const v = typeof raw === "string" ? Number(raw.trim()) : NaN
  if (!Number.isInteger(v) || v < 1) {
    bad(`--${name} must be a whole number of at least 1, got "${raw}"`)
    return null
  }
  return v
}

async function main(): Promise<number> {
  const flags = parseFlags(process.argv.slice(2))
  const cmd = (flags._ as string[])[0]
  if (!cmd || flags.help || flags.h) {
    process.stdout.write(HELP)
    return cmd ? 0 : 1
  }
  const known = KNOWN_FLAGS[cmd]
  if (known) {
    for (const key of Object.keys(flags)) {
      if (key !== "_" && !known.has(key)) return bad(`unknown flag --${key} for '${cmd}' - see --help`, "UNKNOWN_FLAG")
    }
  }

  if (cmd === "search") {
    for (const f of ["query", "board"]) {
      if (flags[f] !== undefined && (typeof flags[f] !== "string" || !(flags[f] as string).trim())) return bad(`--${f} requires a non-empty value`)
    }
    const board = ((flags.board as string | undefined) ?? "all").toLowerCase()
    if (board !== "all" && !BOARDS.includes(board as BoardName)) return bad(`--board must be one of ${BOARDS.join("|")}|all, got "${board}"`)
    const fmt = (flags.format as string | undefined) ?? "json"
    if (!["json", "table", "plain"].includes(fmt)) return bad(`--format must be one of json|table|plain, got "${fmt}"`)
    const jobage = intFlag("jobage", flags.jobage)
    const page = intFlag("page", flags.page)
    const limit = intFlag("limit", flags.limit)
    if (jobage === null || page === null || limit === null) return 1
    if (page && page > 1) return bad("Only --page 1 is supported: the boards' later pages need a session-bound or server-action request this CLI doesn't make. Narrow --query instead.", "PAGE_UNSUPPORTED")
    const opts: SearchOpts = {
      board: board as SearchOpts["board"],
      query: (flags.query as string | undefined)?.trim(),
      remote: flags.remote === true,
      us: flags.us === true,
      jobage: jobage ?? undefined,
      limit: limit ?? undefined,
      format: fmt as SearchOpts["format"],
    }
    return runSearch(opts)
  }

  if (cmd === "detail") {
    const url = (flags._ as string[])[1]
    if (!url) return bad("detail requires a posting <url>", "NO_ID")
    const fmt = (flags.format as string | undefined) ?? "json"
    if (!["json", "plain"].includes(fmt)) return bad(`--format must be one of json|plain, got "${fmt}"`)
    return runDetail({ url, format: fmt as "json" | "plain" })
  }

  return bad(`Unknown command "${cmd}"`, "BAD_CMD")
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    process.stderr.write(JSON.stringify({ error: e instanceof Error ? e.message : String(e), code: "INTERNAL_ERROR" }) + "\n")
    process.exit(1)
  })
