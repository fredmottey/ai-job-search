import { emit, errorTypeFor } from "../telemetry.js"
import { cleanSnippet, daysAgoIso, exaPost, stripInvisible, writeError, CliError, type ExaResponse, type ExaResult } from "../helpers.js"

// Company research: four Exa searches run in parallel, each answering one
// question the job workflow asks about an employer. Results are leads with
// their source URLs - per 09-web-research.md a snippet is never a citable
// source on its own; fetch the page before a fact goes into a letter.

export interface CompanyOpts {
  name: string
  domain?: string
  months: number
  format: "json" | "plain"
}

export interface Lead {
  title: string | null
  url: string
  date: string | null
  snippet: string | null
}

export interface Profile {
  name: string | null
  description: string | null
  founded: number | null
  employees: number | null
  headquarters: string | null
  funding_total_usd: number | null
  latest_round: { name: string | null; date: string | null; amount_usd: number | null } | null
  revenue_annual_usd: number | null
  source_url: string | null
}

export const SECTIONS = ["news", "engineering", "culture"] as const

/** The Exa /search bodies for one company lookup. Exported for tests. */
export function buildBodies(opts: CompanyOpts): Record<string, Record<string, unknown>> {
  const q = JSON.stringify(opts.name) // quoted so multi-word names stay together
  const since = daysAgoIso(opts.months * 30)
  const hl = (query: string) => ({ highlights: { query, maxCharacters: 400 } })
  return {
    profile: {
      query: opts.domain ? `${opts.name} (${opts.domain})` : opts.name,
      type: "lite",
      category: "company",
      numResults: 3,
      ...(opts.domain ? { includeDomains: [opts.domain] } : {}),
      contents: hl("what the company does, size, funding, headquarters"),
    },
    news: {
      query: `${q} layoffs OR funding round OR acquisition OR revenue OR leadership change`,
      type: "lite",
      category: "news",
      numResults: 8,
      startPublishedDate: since,
      contents: hl("layoffs, funding, acquisition, revenue, financial health, leadership"),
    },
    engineering: {
      query: `${q} engineering blog: testing, test automation, CI, developer experience, platform`,
      type: "lite",
      numResults: 5,
      ...(opts.domain ? { includeDomains: [opts.domain, `*.${opts.domain}`] } : {}),
      contents: hl("engineering practices, tech stack, testing and CI"),
    },
    culture: {
      query: `${q} employee reviews: work-life balance, engineering culture, remote work`,
      type: "lite",
      numResults: 5,
      ...(opts.domain ? { excludeDomains: [opts.domain] } : {}),
      contents: hl("work-life balance, culture, management, remote policy"),
    },
  }
}

function toLead(r: ExaResult): Lead | null {
  if (!r.url || !/^https?:\/\//i.test(r.url)) return null
  return {
    title: r.title ? r.title.replace(/\s+/g, " ").trim() : null,
    url: r.url,
    date: r.publishedDate ? r.publishedDate.slice(0, 10) : null,
    snippet: cleanSnippet(r.highlights?.join(" … ")),
  }
}

export function toProfile(res: ExaResponse): Profile | null {
  const first = res.results?.[0]
  if (!first) return null
  const ent = res.results?.flatMap((r) => r.entities ?? []).find((e) => e.type === "company")
  const p = ent?.properties
  const hq = [p?.headquarters?.city, p?.headquarters?.country].filter(Boolean).join(", ")
  const round = p?.financials?.fundingLatestRound
  return {
    name: p?.name ?? first.title ?? null,
    description: cleanSnippet(p?.description ?? first.highlights?.join(" … "), 600),
    founded: p?.foundedYear ?? null,
    employees: p?.workforce?.total ?? null,
    headquarters: hq || null,
    funding_total_usd: p?.financials?.fundingTotal ?? null,
    latest_round: round ? { name: round.name ?? null, date: round.date ?? null, amount_usd: round.amount ?? null } : null,
    revenue_annual_usd: p?.financials?.revenueAnnual ?? null,
    source_url: first.url ?? null,
  }
}

function renderPlain(out: ReturnType<typeof assemble>): string {
  const lines: string[] = [`# ${out.company}`, ""]
  const p = out.profile
  if (p) {
    lines.push("## Profile")
    if (p.description) lines.push(p.description)
    const facts = [
      p.founded ? `founded ${p.founded}` : "",
      p.employees ? `~${p.employees} employees` : "",
      p.headquarters ? `HQ ${p.headquarters}` : "",
      p.funding_total_usd ? `funding total $${p.funding_total_usd.toLocaleString("en-US")}` : "",
      p.latest_round ? `latest round ${p.latest_round.name ?? "?"} ${p.latest_round.date ?? ""}`.trim() : "",
    ].filter(Boolean)
    if (facts.length) lines.push(facts.join(" · "))
    if (p.source_url) lines.push(`source: ${p.source_url}`)
    lines.push("")
  }
  for (const s of SECTIONS) {
    lines.push(`## ${s[0].toUpperCase()}${s.slice(1)}`)
    const leads = out[s]
    if (!leads.length) lines.push("(nothing found)")
    for (const l of leads) {
      lines.push(`- ${l.title ?? "(untitled)"}${l.date ? ` (${l.date})` : ""}`, `  ${l.url}`)
      if (l.snippet) lines.push(`  ${l.snippet}`)
    }
    lines.push("")
  }
  if (out.meta.failed.length) lines.push(`Failed sections: ${out.meta.failed.join(", ")}`)
  lines.push(`Cost: ${out.meta.cost_dollars === null ? "unknown" : `$${out.meta.cost_dollars.toFixed(4)}`}`)
  return lines.join("\n")
}

function assemble(opts: CompanyOpts, got: Record<string, ExaResponse | Error>) {
  const failed = Object.entries(got).filter(([, v]) => v instanceof Error).map(([k]) => k)
  const ok = (k: string) => (got[k] instanceof Error ? undefined : (got[k] as ExaResponse))
  const leads = (k: string) => (ok(k)?.results ?? []).map(toLead).filter((l): l is Lead => l !== null)
  const costs = Object.values(got).filter((v): v is ExaResponse => !(v instanceof Error)).map((r) => r.costDollars?.total)
  return {
    company: opts.name,
    meta: {
      domain: opts.domain ?? null,
      since: daysAgoIso(opts.months * 30).slice(0, 10),
      requests: Object.keys(got).length,
      failed,
      cost_dollars: costs.every((c) => typeof c === "number") ? Number(costs.reduce((a, b) => a! + b!, 0)!.toFixed(6)) : null,
    },
    profile: ok("profile") ? toProfile(ok("profile")!) : null,
    news: leads("news"),
    engineering: leads("engineering"),
    culture: leads("culture"),
  }
}

/** The company.research telemetry event: public company data and counts only. */
function logResearch(opts: CompanyOpts, started: number, out: ReturnType<typeof assemble> | null, err?: unknown): void {
  const base = { portal: "exa-search", company: opts.name, domain: opts.domain ?? null, months: opts.months }
  const durationMs = performance.now() - started
  if (!out) {
    emit("company.research", "error", { ...base, sections_ok: 0, sections_failed: 4 },
      { errorType: errorTypeFor(err instanceof CliError ? err.code : undefined), durationMs })
    return
  }
  emit("company.research", "ok", {
    ...base,
    sections_ok: out.meta.requests - out.meta.failed.length,
    sections_failed: out.meta.failed.length,
    failed_sections: out.meta.failed.join(",") || null,
    profile_found: out.profile !== null,
    news_leads: out.news.length,
    engineering_leads: out.engineering.length,
    culture_leads: out.culture.length,
    cost_usd: out.meta.cost_dollars,
  }, { durationMs })
}

export async function runCompany(opts: CompanyOpts): Promise<number> {
  const started = performance.now()
  try {
    const bodies = buildBodies(opts)
    const entries = await Promise.all(
      Object.entries(bodies).map(async ([k, body]) => {
        try {
          return [k, await exaPost<ExaResponse>("/search", body)] as const
        } catch (e) {
          // A missing key or exhausted balance fails every section the same
          // way: report it once instead of four empty sections.
          if (e instanceof CliError && ["MISSING_CREDENTIALS", "AUTH_FAILED", "OUT_OF_CREDITS"].includes(e.code)) throw e
          return [k, e instanceof Error ? e : new Error(String(e))] as const
        }
      }),
    )
    const got = Object.fromEntries(entries) as Record<string, ExaResponse | Error>
    if (Object.values(got).every((v) => v instanceof Error)) {
      const first = Object.values(got)[0] as Error
      throw first
    }
    const out = stripInvisible(assemble(opts, got))
    logResearch(opts, started, out)
    process.stdout.write((opts.format === "plain" ? renderPlain(out) : JSON.stringify(out, null, 2)) + "\n")
    return 0
  } catch (e) {
    logResearch(opts, started, null, e)
    writeError(e instanceof Error ? e.message : String(e), e instanceof CliError ? e.code : "COMPANY_FAILED")
    return 1
  }
}
