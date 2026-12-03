// Data source: the public Hacker News Algolia API (https://hn.algolia.com/api).
// No authentication, no robots.txt restrictions, JSON responses.
//   - Monthly "Ask HN: Who is hiring?" threads, posted by the `whoishiring` account
//     on the first weekday of each month. Each TOP-LEVEL comment is one job posting;
//     replies are discussion and are dropped.
//   - HN "job" stories: the job ads YC companies post on news.ycombinator.com/jobs
//     ("<Company> (YC W24) Is Hiring ..."). This is the public YC-startup feed
//     (Work at a Startup itself is login-walled).

export const ALGOLIA = "https://hn.algolia.com/api/v1"
export const HN_ITEM = "https://news.ycombinator.com/item?id="

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA = "Mozilla/5.0 (compatible; hn-hiring-cli/1.0)"

/** Fetch JSON with exponential backoff + jitter on 429/5xx. Returns null on a 404. */
export async function jsonFetch<T = any>(url: string): Promise<T | null> {
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    })
    if (response.status === 429 || response.status >= 500) {
      if (attempt === maxRetries) throw new Error(`Request failed: ${response.status} ${response.statusText}`)
      const jitter = Math.floor(Math.random() * 500)
      await new Promise((r) => setTimeout(r, delay + jitter))
      delay = Math.min(delay * 2, 8000)
      continue
    }
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Request failed: ${response.status} ${response.statusText}`)
    return (await response.json()) as T
  }
  throw new Error("Request failed after max retries")
}

/**
 * Convert a Unicode code point to a string. Uses `fromCodePoint` (not
 * `fromCharCode`) so supplementary-plane code points (e.g. emoji, U+1F600)
 * decode correctly, and drops out-of-range values instead of throwing.
 */
function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    // Numeric character references: decimal (&#233;) and hexadecimal (&#xE9;).
    .replace(/&#(\d+);/g, (_, dec) => numericEntity(parseInt(dec, 10)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, hex) => numericEntity(parseInt(hex, 16)))
    .replace(/&nbsp;/g, " ")
}

/**
 * Characters a reader of the posting never sees but a model reading this
 * output does: C0/C1 controls other than tab, newline and carriage return, the
 * soft hyphen, bidi marks/embeddings/overrides/isolates, zero-width characters
 * and invisible operators, the BOM, variation selectors, and Unicode tag
 * characters (U+E0000-E007F), which can spell out a whole hidden instruction.
 * Listing text is third-party data, and these arrive raw in a portal's JSON or
 * markup as easily as through a numeric entity.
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

/** Whether an opening tag's attributes keep it from rendering: `hidden`, or an inline style that hides it. */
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
 * Drop markup a browser never renders - comments (including Word's
 * conditional ones), <script>/<style>/<template> blocks, and elements marked
 * hidden - before tags are stripped. A plain tag strip keeps their text, which
 * hands the model words the posting's reader never saw. CSS-only tricks
 * (off-screen, zero font size) need a renderer and are not caught here.
 */
export function visibleHtml(html: string): string {
  const src = html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(script|style|template)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, "")
  // One pass, collecting what is kept: slicing the string per hidden element
  // would make a page full of them quadratic.
  const open = /<([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*)?>/g
  const kept: string[] = []
  let from = 0
  let m: RegExpExecArray | null
  while ((m = open.exec(src)) !== null) {
    if (!m[2] || !isHiddenTag(m[2])) continue
    const tag = m[1].toLowerCase()
    let end = open.lastIndex
    if (!VOID_TAGS.has(tag) && !m[0].endsWith("/>")) {
      // Skip to the matching close tag, counting nested same-name elements. An
      // unclosed hidden element runs to the end: failing closed drops visible
      // text, failing open would leak the hidden text.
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

function stripTags(html: string): string {
  return visibleHtml(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

function clean(html: string): string {
  return decodeHtmlEntities(stripTags(html))
}

/** HN comment HTML -> readable text, keeping paragraph breaks. Hidden markup is dropped first. */
export function htmlToText(html: string): string {
  const withBreaks = visibleHtml(html)
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<p>/gi, "\n\n")
    .replace(/<\/(p|li|pre|div)>/gi, "\n")
  return withBreaks
    .split("\n")
    .map((l) => decodeHtmlEntities(l.replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export interface JobResult {
  id: string
  title: string | null
  company: string | null
  location: string | null
  date: string | null
  url: string
  source: "whoishiring" | "yc-job"
  thread: string | null
  remote: boolean
  snippet: string | null
}

export interface JobDetail extends JobResult {
  description: string | null
  externalUrl: string | null
}

const ROLE_RE = /\b(engineer|developer|sdet|qa|test|architect|scientist|designer|manager|lead|devops|sre|founding|staff|principal|senior|intern|analyst|researcher|head of|director|mts|member of technical)\b/i
const LOC_RE = /\b(remote|onsite|on-site|hybrid|in[- ]office|usa?|united states|uk|europe|eu|canada|worldwide|anywhere|[A-Z][a-z]+,\s*[A-Z]{2})\b/i
const MISC_RE = /\b(full[- ]?time|part[- ]?time|contract|intern(ship)?|visa|\$|€|£|equity|salary|https?:|www\.)/i

/**
 * Parse the conventional Who's Hiring header line:
 *   "Company | Role(s) | Location | REMOTE | Full-time | $150k | https://..."
 * Heuristic by design - every field falls back to null rather than guessing.
 */
export function parseHeader(text: string): { company: string | null; title: string | null; location: string | null } {
  const first = text.split("\n").find((l) => l.trim()) ?? ""
  const parts = first.split(/\s+[|•·–—]\s+|\s*\|\s*/).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return { company: null, title: null, location: null }
  const company = parts[0].length <= 80 && !MISC_RE.test(parts[0]) ? parts[0] : null
  let title: string | null = null
  const locs: string[] = []
  for (const p of parts.slice(1)) {
    if (p.length > 160) continue
    if (!title && ROLE_RE.test(p) && !MISC_RE.test(p)) {
      title = p
      continue
    }
    if (LOC_RE.test(p) && !/\$|€|£|https?:/.test(p)) locs.push(p)
  }
  return { company, title, location: locs.length ? locs.join(" | ") : null }
}

/** Split "Acme (YC W24) Is Hiring a Senior Engineer" into company + role. */
export function parseJobStoryTitle(t: string): { company: string | null; title: string } {
  const m = t.match(/^(.*?)\s*\((?:YC\s+)?[A-Z]\d{2}\)\s*(?:is\s+)?(?:hiring|hires)\s*(?:an?\s+)?(.*)$/i)
  if (m) return { company: m[1].trim() || null, title: m[2].trim() || t }
  return { company: null, title: t }
}

export function isRemote(text: string): boolean {
  return /\bremote\b/i.test(text.split("\n").slice(0, 3).join(" "))
}

export function isoDate(ts: number | string | null | undefined): string | null {
  if (ts === null || ts === undefined) return null
  const d = typeof ts === "number" ? new Date(ts * 1000) : new Date(ts)
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}

export function snippet(text: string, max = 280): string | null {
  const s = text.replace(/\s+/g, " ").trim()
  if (!s) return null
  return s.length > max ? s.slice(0, max - 1) + "…" : s
}
