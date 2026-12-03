// Data source: the Exa search API (https://api.exa.ai), a paid semantic web-search
// service. Exa holds no job listings of its own: `search` restricts Exa to the
// public pages of applicant-tracking systems (Greenhouse, Lever, Ashby, Workday)
// and parses title/company/location out of each result's title and URL.
// `detail` and `company` use the same API. Every call is billed to the key in
// EXA_API_TOKEN - see SKILL.md "Setup".

export const API_BASE = "https://api.exa.ai"
export const TOKEN_ENV = "EXA_API_TOKEN"

const UA = "Mozilla/5.0 (compatible; exa-search-cli/1.0)"

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

/** A failure the CLI reports with a specific stderr code. */
export class CliError extends Error {
  constructor(message: string, readonly code: string) {
    super(message)
  }
}

/**
 * The API base. Tests point it at a local mock through EXA_BASE_URL; only a
 * loopback http URL is accepted, so the variable can never send the API key to
 * another host.
 */
export function apiBase(): string {
  const override = process.env.EXA_BASE_URL
  if (!override) return API_BASE
  let u: URL
  try {
    u = new URL(override)
  } catch {
    throw new CliError(`EXA_BASE_URL is not a URL: "${override}"`, "BAD_ENV")
  }
  if (u.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)) {
    throw new CliError("EXA_BASE_URL may only point at a loopback http URL (test mock)", "BAD_ENV")
  }
  return override.replace(/\/$/, "")
}

/** The API key, from the environment only - never a flag, never a file. */
export function apiToken(): string {
  const t = process.env[TOKEN_ENV]?.trim()
  if (!t) {
    throw new CliError(
      `${TOKEN_ENV} is not set. Export your Exa API key as ${TOKEN_ENV} (see SKILL.md "Setup"); every call is billed to that key.`,
      "MISSING_CREDENTIALS",
    )
  }
  return t
}

/**
 * POST JSON to an Exa endpoint with exponential backoff and jitter on 429/5xx.
 * 401/403 and 402 map to their own error codes so a bad key or an empty
 * balance is not mistaken for a search that found nothing.
 */
export async function exaPost<T>(path: string, body: unknown): Promise<T> {
  const token = apiToken()
  const url = `${apiBase()}${path}`
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "User-Agent": UA,
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-api-key": token,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    })
    if (response.status === 429 || response.status >= 500) {
      if (attempt === maxRetries) {
        throw new CliError(`Exa request failed: ${response.status} ${response.statusText}`, response.status === 429 ? "RATE_LIMITED" : "API_ERROR")
      }
      const jitter = Math.floor(Math.random() * 500)
      await new Promise((r) => setTimeout(r, delay + jitter))
      delay = Math.min(delay * 2, 8000)
      continue
    }
    if (!response.ok) {
      const text = await response.text()
      let msg = text.slice(0, 300)
      try {
        msg = (JSON.parse(text) as { error?: string }).error ?? msg
      } catch {
        /* not JSON */
      }
      const code =
        response.status === 401 || response.status === 403
          ? "AUTH_FAILED"
          : response.status === 402
            ? "OUT_OF_CREDITS"
            : response.status === 404
              ? "NOT_FOUND"
              : "BAD_REQUEST"
      throw new CliError(`Exa ${response.status}: ${stripInvisible(msg)}`, code)
    }
    return (await response.json()) as T
  }
  throw new CliError("Exa request failed after max retries", "API_ERROR")
}

// ---------------------------------------------------------------- Exa shapes

export interface ExaResult {
  id?: string
  url?: string
  title?: string | null
  publishedDate?: string | null
  author?: string | null
  text?: string
  highlights?: string[]
  entities?: ExaEntity[]
}

export interface ExaEntity {
  type?: string
  properties?: {
    name?: string
    foundedYear?: number
    description?: string
    workforce?: { total?: number }
    headquarters?: { city?: string; country?: string }
    financials?: {
      revenueAnnual?: number
      fundingTotal?: number
      fundingLatestRound?: { name?: string; date?: string; amount?: number }
    }
  }
}

export interface ExaResponse {
  results?: ExaResult[]
  costDollars?: { total?: number }
  statuses?: { id: string; status: string; error?: { tag?: string; httpStatusCode?: number | null } | null }[]
  requestId?: string
}

// ------------------------------------------------------------ ATS parsing

/** ATS key -> domains passed to Exa's includeDomains. */
export const ATS_DOMAINS: Record<string, string[]> = {
  greenhouse: ["job-boards.greenhouse.io", "boards.greenhouse.io", "job-boards.eu.greenhouse.io"],
  lever: ["jobs.lever.co", "jobs.eu.lever.co"],
  ashby: ["jobs.ashbyhq.com"],
  workday: ["myworkdayjobs.com"],
}

export interface JobHit {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  ats: string
  snippet: string | null
}

export interface AtsInfo {
  ats: string
  slug: string
  location: string | null
}

/**
 * Identify an individual posting URL on a supported ATS. Board index pages,
 * department listings and apply forms return null: they are not one posting.
 * Hosts are compared through URL parsing, so look-alike hosts do not match.
 */
export function atsInfo(raw: string): AtsInfo | null {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return null
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null
  const host = u.hostname.toLowerCase()
  const parts = u.pathname.split("/").filter(Boolean)

  if (/^(job-boards(\.eu)?|boards)\.greenhouse\.io$/.test(host)) {
    // /<company>/jobs/<numeric id>
    if (parts.length >= 3 && parts[1] === "jobs" && /^\d+$/.test(parts[2])) {
      return { ats: "greenhouse", slug: parts[0], location: null }
    }
    return null
  }
  if (/^jobs(\.eu)?\.lever\.co$/.test(host)) {
    // /<company>/<uuid>, not /<company>/<uuid>/apply
    if (parts.length === 2 && /^[0-9a-f-]{36}$/i.test(parts[1])) {
      return { ats: "lever", slug: parts[0], location: null }
    }
    return null
  }
  if (host === "jobs.ashbyhq.com") {
    if (parts.length === 2 && /^[0-9a-f-]{36}$/i.test(parts[1])) {
      return { ats: "ashby", slug: parts[0], location: null }
    }
    return null
  }
  const wd = host.match(/^([a-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/)
  if (wd) {
    // /[<lang>/]<site>/job/<location>/<title-slug>_<req id>
    const j = parts.indexOf("job")
    if (j >= 1 && parts.length >= j + 3 && /_[A-Za-z0-9-]+$/.test(parts[parts.length - 1])) {
      const loc = decodeURIComponent(parts[j + 1]).split("---").map((s) => s.replace(/-/g, " ").trim()).join(" - ").trim()
      return { ats: "workday", slug: wd[1], location: loc || null }
    }
    return null
  }
  return null
}

/** "acme-corp" -> "Acme Corp". Only a fallback when the page title names no company. */
export function prettySlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Split an ATS page title into job title and company. Observed shapes:
 *   Greenhouse  "Job Application for <title> at <company>"
 *   Lever       "<company> - <title>"
 *   Ashby       "<title> @ <company>"  or  "<title> - <company>"
 *   Workday     "<title>"
 */
export function splitTitle(raw: string, ats: string, slug: string): { title: string; company: string | null } {
  const t = raw.replace(/\s+/g, " ").trim()
  const gh = t.match(/^Job Application for (.+) at (.+)$/i)
  if (gh) return { title: gh[1].trim(), company: gh[2].trim() }
  const at = t.match(/^(.+?) @ (.+)$/)
  if (at) return { title: at[1].trim(), company: at[2].trim() }

  const sameAsSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "") === slug.toLowerCase().replace(/[^a-z0-9]/g, "")
  // Greenhouse and Ashby as Exa indexes them (seen live 2026-11-14): "<title> at <Company>".
  // Split only when the tail matches the board slug, so a title like
  // "Engineer at Scale" on another board is left whole.
  const atWord = t.match(/^(.+) at ([^]+)$/)
  if (atWord && sameAsSlug(atWord[2])) {
    const co = atWord[2].trim()
    // "Hims-and-hers" is the slug echoed back; make it readable.
    return { title: atWord[1].trim(), company: /[-_]/.test(co) ? prettySlug(co) : co }
  }
  const dash = t.split(/ [-–|] /)
  if (dash.length >= 2) {
    const first = dash[0].trim()
    const last = dash[dash.length - 1].trim()
    if (ats === "lever" || sameAsSlug(first)) return { title: dash.slice(1).join(" - ").trim(), company: first }
    if (sameAsSlug(last)) return { title: dash.slice(0, -1).join(" - ").trim(), company: last }
  }
  return { title: t, company: null }
}

/** Turn one Exa result into a job hit, or null when it is not a single ATS posting. */
export function toJobHit(r: ExaResult): JobHit | null {
  const url = (r.url || "").trim()
  const info = atsInfo(url)
  if (!info || !r.title) return null
  const { title, company } = splitTitle(r.title, info.ats, info.slug)
  if (!title) return null
  const u = new URL(url)
  return {
    id: `${u.origin}${u.pathname}`.replace(/\/$/, ""),
    title,
    company: company || prettySlug(info.slug) || null,
    location: info.location,
    date: r.publishedDate ? r.publishedDate.slice(0, 10) : null,
    url: `${u.origin}${u.pathname}`.replace(/\/$/, ""),
    ats: info.ats,
    snippet: r.highlights && r.highlights.length ? r.highlights.join(" … ").replace(/\s+/g, " ").trim() : null,
  }
}

/** ISO timestamp `days` days ago, for startPublishedDate. */
export function daysAgoIso(days: number, now = Date.now()): string {
  return new Date(now - days * 86400_000).toISOString()
}

// --------------------------------------------------------- output hygiene

/**
 * Characters a reader of the page never sees but a model reading this output
 * does: C0/C1 controls other than tab, newline and carriage return, the soft
 * hyphen, bidi marks/embeddings/overrides/isolates, zero-width characters and
 * invisible operators, the BOM, variation selectors, and Unicode tag
 * characters (U+E0000-E007F). Exa returns third-party page text; these arrive
 * in it as easily as in raw markup. (Copied from linkedin-search.)
 */
const INVISIBLE_CHARS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F­؜᠎​-‏‪-‮⁠-⁯︀-️﻿\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu

/** Strip INVISIBLE_CHARS from every string in a result, recursively: the CLI's output boundary. */
export function stripInvisible<T>(value: T): T {
  if (typeof value === "string") return value.replace(INVISIBLE_CHARS, "") as T
  if (Array.isArray(value)) return value.map(stripInvisible) as T
  if (value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, stripInvisible(v)])) as T
  }
  return value
}

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])

function isHiddenTag(attrs: string): boolean {
  for (const m of attrs.matchAll(/([^\s"'=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    const name = m[1].toLowerCase()
    const value = m[2] ?? m[3] ?? m[4] ?? ""
    if (name === "hidden") return true
    if (name === "style" && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|mso-hide\s*:\s*all)\b/i.test(value)) {
      return true
    }
  }
  return false
}

/**
 * Drop markup a browser never renders (comments, script/style/template blocks,
 * hidden elements). Exa usually returns extracted text, but page text can still
 * carry raw HTML fragments, so detail text passes through this before tags are
 * stripped. (Copied from linkedin-search.)
 */
export function visibleHtml(html: string): string {
  const src = html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(script|style|template)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, "")
  const open = /<([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*)?>/g
  const kept: string[] = []
  let from = 0
  let m: RegExpExecArray | null
  while ((m = open.exec(src)) !== null) {
    if (!m[2] || !isHiddenTag(m[2])) continue
    const tag = m[1].toLowerCase()
    let end = open.lastIndex
    if (!VOID_TAGS.has(tag) && !m[0].endsWith("/>")) {
      const same = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi")
      same.lastIndex = end
      end = src.length
      let depth = 1
      let s: RegExpExecArray | null
      while ((s = same.exec(src)) !== null) {
        if (s[1]) depth--
        else if (!s[0].endsWith("/>")) depth++
        if (depth === 0) {
          end = same.lastIndex
          break
        }
      }
    }
    kept.push(src.slice(from, m.index))
    from = end
    open.lastIndex = end
  }
  kept.push(src.slice(from))
  return kept.join("")
}

/** Page text for output: hidden markup removed, remaining tags stripped, blank-line runs collapsed. */
export function cleanText(text: string): string {
  return visibleHtml(text)
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** Snippet text for output: one line, hidden markup removed. */
export function cleanSnippet(s: string | null | undefined, max = 400): string | null {
  if (!s) return null
  const t = cleanText(s).replace(/\s+/g, " ").trim()
  if (!t) return null
  return t.length > max ? t.slice(0, max - 1) + "…" : t
}
