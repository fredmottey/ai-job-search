#!/usr/bin/env bun
// Self-contained CLI for the a16z portfolio job board (jobs.a16z.com), read from its
// public server-rendered pages (robots.txt: Allow /). Zero runtime dependencies.

import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"

interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  const alias: Record<string, string> = { q: "query", l: "location", n: "limit" }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("-")) {
      const key = alias[a.replace(/^-+/, "")] ?? a.replace(/^-+/, "")
      const next = argv[i + 1]
      if (next === undefined || next.startsWith("-")) flags[key] = true
      else {
        flags[key] = next
        i++
      }
    } else (flags._ as string[]).push(a)
  }
  return flags
}

const HELP = `a16z-cli — search the a16z portfolio job board (jobs.a16z.com)

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <company_slug/posting_id|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      Keywords (board full-text search over title/company).
  --location, -l <value>  Board location value, e.g. "city:4140963" (Washington, DC).
                          The board has no country filter; combine --remote with US checks.
  --job-type <type>       Board job type, e.g. engineering.
  --remote <mode>         remote | hybrid-or-remote.
  --jobage <days>         Posted within N days.
  --page <n>              Only 1 is supported (25 newest results; see SKILL.md).
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "developer experience" --remote remote --jobage 14 --format table
  bun run src/cli.ts search -q "test infrastructure" --jobage 30 --format table
  bun run src/cli.ts search --job-type engineering --remote hybrid-or-remote -l "city:4140963" --format table
  bun run src/cli.ts detail cognition/589326d3-9dc0-447e-ae0c-972b808f831d --format plain
`

const KNOWN_FLAGS: Record<string, Set<string>> = {
  search: new Set(["query", "location", "job-type", "remote", "jobage", "page", "limit", "format", "help", "h"]),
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
      if (key !== "_" && !known.has(key)) {
        return bad(`unknown flag --${key} for '${cmd}' - flags are never silently ignored; see --help`, "UNKNOWN_FLAG")
      }
    }
  }

  if (cmd === "search") {
    for (const f of ["query", "location", "job-type", "remote"]) {
      if (flags[f] !== undefined && (typeof flags[f] !== "string" || !(flags[f] as string).trim())) {
        return bad(`--${f} requires a non-empty value`)
      }
    }
    const remote = flags.remote as string | undefined
    if (remote && !["remote", "hybrid-or-remote"].includes(remote)) return bad(`--remote must be remote|hybrid-or-remote, got "${remote}"`)
    const fmt = (flags.format as string | undefined) ?? "json"
    if (!["json", "table", "plain"].includes(fmt)) return bad(`--format must be one of json|table|plain, got "${fmt}"`)
    const jobage = intFlag("jobage", flags.jobage)
    const page = intFlag("page", flags.page)
    const limit = intFlag("limit", flags.limit)
    if (jobage === null || page === null || limit === null) return 1
    const opts: SearchOpts = {
      query: flags.query as string | undefined,
      location: flags.location as string | undefined,
      jobType: flags["job-type"] as string | undefined,
      remote: remote as SearchOpts["remote"],
      jobage: jobage ?? undefined,
      page: page ?? 1,
      limit: limit ?? undefined,
      format: fmt as SearchOpts["format"],
    }
    return runSearch(opts)
  }

  if (cmd === "detail") {
    const id = (flags._ as string[])[1]
    if (!id) return bad("detail requires an <id|url>", "NO_ID")
    const fmt = (flags.format as string | undefined) ?? "json"
    if (!["json", "plain"].includes(fmt)) return bad(`--format must be one of json|plain, got "${fmt}"`)
    const opts: DetailOpts = { id, format: fmt as DetailOpts["format"] }
    return runDetail(opts)
  }

  return bad(`Unknown command "${cmd}"`, "BAD_CMD")
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    process.stderr.write(JSON.stringify({ error: e instanceof Error ? e.message : String(e), code: "INTERNAL_ERROR" }) + "\n")
    process.exit(1)
  })
