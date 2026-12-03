import { appendFileSync, existsSync, mkdirSync } from "node:fs"
import { dirname, join, resolve } from "node:path"

// One-line JSONL events in the same envelope as tools/telemetry.py, so the
// local relay forwards them to Grafana with the pipeline's other events.
// Telemetry must never break the command: every failure is swallowed.
// CJ_TELEMETRY=0 turns it off; CJ_TELEMETRY_FILE redirects it (tests).

const SCHEMA_VERSION = 1

// Must stay a subset of ERROR_TYPES in tools/telemetry.py.
const ERROR_TYPES = new Set([
  "auth_failed", "out_of_credits", "rate_limited", "http_5xx", "timeout", "bad_output", "unclassified",
])

/** Map a CLI error code to the shared closed error-type list. */
export function errorTypeFor(code: string | undefined): string {
  switch (code) {
    case "MISSING_CREDENTIALS":
    case "AUTH_FAILED":
      return "auth_failed"
    case "OUT_OF_CREDITS":
      return "out_of_credits"
    case "RATE_LIMITED":
      return "rate_limited"
    case "API_ERROR":
      return "http_5xx"
    default:
      return "unclassified"
  }
}

function eventsFile(): string | null {
  const override = process.env.CJ_TELEMETRY_FILE
  if (override) return override
  // src -> cli -> exa-search -> skills -> .agents -> repo root. Only write
  // inside the job-search repo, where the relay knows where to look.
  const root = resolve(import.meta.dir, "..", "..", "..", "..", "..")
  return existsSync(join(root, "tools", "telemetry.py")) ? join(root, "telemetry", "events.jsonl") : null
}

export function emit(
  event: string,
  status: "ok" | "error",
  fields: Record<string, unknown>,
  opts: { errorType?: string; durationMs?: number } = {},
): void {
  if (process.env.CJ_TELEMETRY === "0") return
  try {
    const file = eventsFile()
    if (!file) return
    const errorType = status === "error" ? (ERROR_TYPES.has(opts.errorType ?? "") ? opts.errorType! : "unclassified") : null
    const record: Record<string, unknown> = {
      event,
      schema_version: SCHEMA_VERSION,
      ts: new Date().toISOString(),
      session: process.env.CJ_SESSION || null,
      run_id: null,
      status,
      error_type: errorType,
      duration_ms: opts.durationMs === undefined ? null : Math.round(opts.durationMs),
    }
    for (const [k, v] of Object.entries(fields)) if (!(k in record)) record[k] = v
    mkdirSync(dirname(file), { recursive: true })
    appendFileSync(file, JSON.stringify(record) + "\n", "utf8")
  } catch {
    // never let telemetry fail the command
  }
}
