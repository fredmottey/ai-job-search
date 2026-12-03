#!/usr/bin/env bun
// Self-contained CLI for Hacker News "Ask HN: Who is hiring?" monthly threads and
// YC company job posts, via the public HN Algolia API. Zero runtime dependencies.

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

const HELP = `hn-hiring-cli — search HN "Who is hiring?" threads and YC startup job posts

USAGE
  bun run src/cli.ts search [flags]
  bun run src/cli.ts detail <id|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      Keywords (full-text, server-side). Recommended.
  --location, -l <list>   Client-side filter, comma-separated alternatives matched in the
                          posting header/snippet, e.g. "remote,virginia,washington, dc".
  --source <src>          whoishiring | yc | all (default all). "yc" = HN job ads from YC companies.
  --month <YYYY-MM>       Which monthly thread (default: latest).
  --jobage <days>         Only postings created within N days.
  --page <n>              1-indexed page (50 raw hits/page per source). Default 1.
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "SDET" --format table
  bun run src/cli.ts search -q "developer experience" -l "remote" --format table
  bun run src/cli.ts search -q "test infrastructure" --month 2026-10 --format table
  bun run src/cli.ts search -q "platform" --source yc --jobage 30 --format table
  bun run src/cli.ts detail 50338728 --format plain
`

const KNOWN_FLAGS: Record<string, Set<string>> = {
  search: new Set(["query", "location", "source", "month", "jobage", "page", "limit", "format", "help", "h"]),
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
    for (const f of ["query", "location", "source", "month"]) {
      if (flags[f] !== undefined && (typeof flags[f] !== "string" || !(flags[f] as string).trim())) {
        return bad(`--${f} requires a non-empty value`)
      }
    }
    const source = (flags.source as string | undefined) ?? "all"
    if (!["whoishiring", "yc", "all"].includes(source)) return bad(`--source must be whoishiring|yc|all, got "${source}"`)
    const month = flags.month as string | undefined
    if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return bad(`--month must be YYYY-MM, got "${month}"`)
    const fmt = (flags.format as string | undefined) ?? "json"
    if (!["json", "table", "plain"].includes(fmt)) return bad(`--format must be one of json|table|plain, got "${fmt}"`)
    const jobage = intFlag("jobage", flags.jobage)
    const page = intFlag("page", flags.page)
    const limit = intFlag("limit", flags.limit)
    if (jobage === null || page === null || limit === null) return 1
    const opts: SearchOpts = {
      query: flags.query as string | undefined,
      location: flags.location as string | undefined,
      source: source as SearchOpts["source"],
      month,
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
