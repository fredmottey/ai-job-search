#!/usr/bin/env bun
// exa-search CLI: job postings on applicant-tracking systems (Greenhouse, Lever,
// Ashby, Workday) found through the Exa search API, plus employer research.
// Zero runtime dependencies. Needs EXA_API_TOKEN; every call is billed.

import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"
import { runCompany, type CompanyOpts } from "./commands/company.js"
import { ATS_DOMAINS } from "./helpers.js"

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
      if (next === undefined || next.startsWith("-")) {
        flags[key] = true
      } else {
        flags[key] = next
        i++
      }
    } else {
      ;(flags._ as string[]).push(a)
    }
  }
  return flags
}

const HELP = `exa-search — US job postings on ATS pages (Greenhouse, Lever, Ashby, Workday) via the Exa API,
plus employer research. Requires EXA_API_TOKEN. Every call is billed to that key.

USAGE
  bun run src/cli.ts search -q "<role>" [flags]
  bun run src/cli.ts detail <url> [--format json|plain]
  bun run src/cli.ts company "<name>" [--domain <host>] [--months <n>] [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      Role / skills, in plain language. REQUIRED.
  --location, -l <text>   Added to the query text ("Remote US", "Washington, DC"). Exa has no
                          structured location filter.
  --jobage <days>         Only pages Exa dates within N days. Many ATS pages carry no date and
                          are then excluded - see SKILL.md.
  --ats <list>            Comma list of ${Object.keys(ATS_DOMAINS).join(", ")}. Default: all.
  --mode <lite|auto>      Exa search type. lite (default) is cheaper; auto searches deeper.
  --snippets              Also return a short location/remote/salary highlight per result (extra cost).
  --page <n>              1-indexed page of 10. Exa has no paging: page N fetches N*10 results.
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

COMPANY FLAGS
  --domain <host>         The company's own domain (e.g. affirm.com): sharpens the profile and
                          engineering searches, and keeps it out of the culture search.
  --months <n>            News window in months. Default 12.
  --format <fmt>          json (default) | plain.

EXAMPLES
  bun run src/cli.ts search -q "Staff SDET test infrastructure" -l "Remote US" --format table
  bun run src/cli.ts search -q "developer productivity engineer CI" --ats greenhouse,ashby --jobage 30
  bun run src/cli.ts detail "<url from a search result>" --format plain
  bun run src/cli.ts company "Workiva" --domain workiva.com --format plain
`

const KNOWN_FLAGS: Record<string, Set<string>> = {
  search: new Set(["query", "location", "jobage", "ats", "mode", "snippets", "page", "limit", "format", "help", "h"]),
  detail: new Set(["format", "help", "h"]),
  company: new Set(["domain", "months", "format", "help", "h"]),
}

function fail(error: string, code: string): number {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
  return 1
}

function intFlag(name: string, raw: string | boolean | string[], max?: number): number | string {
  const val = typeof raw === "string" ? Number(raw.trim()) : NaN
  if (!Number.isInteger(val) || val < 1 || (max !== undefined && val > max)) {
    return `--${name} must be a whole number of at least 1${max ? ` and at most ${max}` : ""}, got "${raw}"`
  }
  return val
}

function strFlag(flags: Flags, name: string): string | undefined | null {
  const v = flags[name]
  if (v === undefined) return undefined
  return typeof v === "string" && v.trim() ? v.trim() : null
}

async function main(): Promise<number> {
  const flags = parseFlags(process.argv.slice(2))
  const cmd = (flags._ as string[])[0]

  if (!cmd || flags.help || flags.h) {
    process.stdout.write(HELP)
    return cmd ? 0 : 1
  }

  const known = KNOWN_FLAGS[cmd]
  if (!known) return fail(`Unknown command "${cmd}"`, "BAD_CMD")
  for (const key of Object.keys(flags)) {
    if (key !== "_" && !known.has(key)) {
      return fail(
        `unknown flag --${key} for '${cmd}' - flags are never silently ignored, because a discarded filter changes what the search returns; see --help`,
        "UNKNOWN_FLAG",
      )
    }
  }

  const format = flags.format !== undefined ? String(flags.format) : "json"

  if (cmd === "search") {
    const query = strFlag(flags, "query")
    if (!query) return fail("the --query/-q flag is required and needs a non-empty value", query === undefined ? "NO_QUERY" : "BAD_ARG")
    const location = strFlag(flags, "location")
    if (location === null) return fail("--location requires a non-empty value", "BAD_ARG")
    if (!["json", "table", "plain"].includes(format)) return fail(`--format must be one of json|table|plain, got "${format}"`, "BAD_ARG")

    let ats = Object.keys(ATS_DOMAINS)
    if (flags.ats !== undefined) {
      if (typeof flags.ats !== "string") return fail("--ats needs a comma list", "BAD_ARG")
      ats = flags.ats.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
      const bad = ats.filter((a) => !(a in ATS_DOMAINS))
      if (!ats.length || bad.length) return fail(`--ats accepts ${Object.keys(ATS_DOMAINS).join(", ")}; got "${flags.ats}"`, "BAD_ARG")
    }
    const mode = flags.mode === undefined ? "lite" : String(flags.mode)
    if (mode !== "lite" && mode !== "auto") return fail(`--mode must be lite or auto, got "${mode}"`, "BAD_ARG")
    if (flags.snippets !== undefined && flags.snippets !== true) return fail("--snippets takes no value", "BAD_ARG")

    const nums: Record<string, number | undefined> = {}
    for (const [name, max] of [["jobage", 3650], ["page", 10], ["limit", 100]] as const) {
      if (flags[name] === undefined) continue
      const v = intFlag(name, flags[name], max)
      if (typeof v === "string") return fail(v, "BAD_ARG")
      nums[name] = v
    }
    const opts: SearchOpts = {
      query,
      location: location ?? undefined,
      jobage: nums.jobage,
      ats,
      mode,
      snippets: flags.snippets === true,
      page: nums.page ?? 1,
      limit: nums.limit,
      format: format as SearchOpts["format"],
    }
    return runSearch(opts)
  }

  if (cmd === "detail") {
    const id = (flags._ as string[])[1]
    if (!id) return fail("detail requires a posting <url>", "NO_ID")
    if (!["json", "plain"].includes(format)) return fail(`--format must be one of json|plain, got "${format}"`, "BAD_ARG")
    const opts: DetailOpts = { id, format: format as DetailOpts["format"] }
    return runDetail(opts)
  }

  // company
  const name = (flags._ as string[]).slice(1).join(" ").trim()
  if (!name) return fail('company requires a company name, e.g. company "Workiva"', "NO_NAME")
  const domain = strFlag(flags, "domain")
  if (domain === null) return fail("--domain requires a value", "BAD_ARG")
  if (domain !== undefined && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) {
    return fail(`--domain must be a bare hostname like workiva.com, got "${domain}"`, "BAD_ARG")
  }
  let months = 12
  if (flags.months !== undefined) {
    const v = intFlag("months", flags.months, 60)
    if (typeof v === "string") return fail(v, "BAD_ARG")
    months = v
  }
  if (!["json", "plain"].includes(format)) return fail(`--format must be one of json|plain, got "${format}"`, "BAD_ARG")
  const opts: CompanyOpts = { name, domain: domain?.toLowerCase(), months, format: format as CompanyOpts["format"] }
  return runCompany(opts)
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    process.stderr.write(JSON.stringify({ error: e instanceof Error ? e.message : String(e), code: "INTERNAL_ERROR" }) + "\n")
    process.exit(1)
  })
