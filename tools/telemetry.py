#!/usr/bin/env python3
"""Append structured search-pipeline events to a local JSONL log.

The log (`telemetry/events.jsonl`, gitignored) is the local source of truth for
how /scrape, /rank and /notion-sync behaved: one JSON object per line, written
with a fixed envelope so every event can be counted, joined and charted. A
local OpenTelemetry Collector may tail the file and forward it to a backend;
nothing here talks to the network, so an event is never lost to an outage.

Envelope (every event):
    event           dotted name, e.g. "search.query"
    schema_version  int, bumped when a field changes meaning
    ts              UTC ISO-8601 timestamp
    session         $CJ_SESSION from the `cj` launcher (joins Claude Code's
                    own cost/token telemetry), or null
    run_id          groups the events of one /scrape or /rank run, or null
    status          "ok" | "error" | "skipped"
    error_type      one of ERROR_TYPES when status is "error", else null
    duration_ms     int or null
plus event-specific fields.

What never goes in an event: application outcomes, notes, CV text, contact
details or anything else personal. Job titles, companies, portals and query
strings are public posting data and are fine.

Telemetry must never break the tool that emits it: every write failure is
swallowed. Set CJ_TELEMETRY=0 to disable it, CJ_TELEMETRY_FILE to redirect it.

CLI (for the steps an agent performs by hand, such as a WebFetch fallback):
    python3 tools/telemetry.py new-run
    python3 tools/telemetry.py emit --event fetch.detail --run-id R \
        --status error --error-type http_403 --duration-ms 812 \
        --field portal=linkedin-search --field method=fetch_page
"""

import argparse
import json
import os
import sys
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_FILE = ROOT / "telemetry" / "events.jsonl"
SCHEMA_VERSION = 1

STATUSES = ("ok", "error", "skipped")

# Closed list: count error rates by these, never by free text. A new failure
# mode gets a name added here, not an ad-hoc string at the call site.
ERROR_TYPES = (
    # portal search CLIs
    "cli_exit",          # non-zero exit code
    "empty_results",     # exit 0 but no results for the query
    "degraded_fields",   # results with null company/title or undecoded markup
    "rate_limited",      # 429 or a block page
    "timeout",           # the process or request exceeded its time budget
    "bad_output",        # stdout was not the documented JSON
    # posting / detail fetches
    "http_403",
    "http_404",
    "http_405_bot_wall", # 405 or a "human verification" interstitial
    "http_5xx",
    "login_wall",
    "listing_redirect",  # URL resolved to a listing page, not the posting
    "parse_error",       # page fetched but unreadable / empty
    "closed",            # posting positively closed (expired)
    # paid APIs (exa-search)
    "auth_failed",       # missing, invalid or revoked API key
    "out_of_credits",    # account balance exhausted (HTTP 402)
    # integrations and gates
    "notion_error",
    "guard_flagged",     # posting_guard flagged injected or hidden content
    "unclassified",      # fallback; a call site passed an unknown type
)


def telemetry_file() -> Path:
    override = os.environ.get("CJ_TELEMETRY_FILE")
    return Path(override) if override else DEFAULT_FILE


def enabled() -> bool:
    return os.environ.get("CJ_TELEMETRY", "1") != "0"


def new_run_id(prefix: str = "run") -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return f"{prefix}-{stamp}-{uuid.uuid4().hex[:6]}"


def classify_fetch_error(text) -> str:
    """Map a free-text fetch failure (e.g. a scoring agent's fetch_error) to ERROR_TYPES."""
    t = str(text or "").lower()
    if not t:
        return "unclassified"
    checks = (
        ("405", "http_405_bot_wall"), ("human verification", "http_405_bot_wall"),
        ("captcha", "http_405_bot_wall"), ("403", "http_403"), ("forbidden", "http_403"),
        ("404", "http_404"), ("not found", "http_404"), ("429", "rate_limited"),
        ("rate limit", "rate_limited"), ("timeout", "timeout"), ("timed out", "timeout"),
        ("login", "login_wall"), ("sign in", "login_wall"), ("listing", "listing_redirect"),
        ("redirect", "listing_redirect"), ("500", "http_5xx"), ("502", "http_5xx"),
        ("503", "http_5xx"), ("504", "http_5xx"), ("empty", "parse_error"),
        ("parse", "parse_error"), ("unreadable", "parse_error"),
    )
    for needle, kind in checks:
        if needle in t:
            return kind
    return "unclassified"


def emit(event: str, *, status: str = "ok", error_type: str | None = None,
         duration_ms: int | float | None = None, run_id: str | None = None, **fields) -> dict | None:
    """Append one event. Returns the record, or None when disabled or the write failed."""
    if not enabled():
        return None
    if status not in STATUSES:
        fields["status_raw"] = status
        status = "error"
    if status == "error":
        if error_type not in ERROR_TYPES:
            if error_type:
                fields["error_type_raw"] = str(error_type)[:80]
            error_type = "unclassified"
    else:
        error_type = None
    record = {
        "event": event,
        "schema_version": SCHEMA_VERSION,
        "ts": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "session": os.environ.get("CJ_SESSION") or None,
        "run_id": run_id,
        "status": status,
        "error_type": error_type,
        "duration_ms": None if duration_ms is None else int(round(duration_ms)),
    }
    for key, value in fields.items():
        if key not in record:
            record[key] = value
    try:
        path = telemetry_file()
        path.parent.mkdir(parents=True, exist_ok=True)
        line = json.dumps(record, ensure_ascii=False, separators=(",", ":"), default=str)
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(line + "\n")
    except (OSError, TypeError, ValueError):
        return None
    return record


@contextmanager
def timed():
    """`with timed() as t: ...; t.ms` - elapsed milliseconds after the block."""
    class _T:
        ms = 0.0
    t = _T()
    start = time.monotonic()
    try:
        yield t
    finally:
        t.ms = (time.monotonic() - start) * 1000


def read_events(path: Path | None = None) -> list[dict]:
    """Every parseable event in the log; malformed lines are skipped."""
    path = path or telemetry_file()
    events = []
    try:
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if isinstance(obj, dict) and isinstance(obj.get("event"), str):
                    events.append(obj)
    except OSError:
        pass
    return events


def _parse_field(text: str) -> tuple[str, object]:
    if "=" not in text:
        raise argparse.ArgumentTypeError(f"--field needs key=value, got {text!r}")
    key, raw = text.split("=", 1)
    key = key.strip()
    if not key:
        raise argparse.ArgumentTypeError("--field key is empty")
    try:
        value = json.loads(raw)  # numbers, booleans, null, lists stay typed
    except json.JSONDecodeError:
        value = raw
    return key, value


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    run = sub.add_parser("new-run", help="print a fresh run id")
    run.add_argument("--prefix", default="run")
    em = sub.add_parser("emit", help="append one event")
    em.add_argument("--event", required=True)
    em.add_argument("--run-id")
    em.add_argument("--status", default="ok", choices=STATUSES)
    em.add_argument("--error-type", choices=ERROR_TYPES)
    em.add_argument("--duration-ms", type=float)
    em.add_argument("--field", action="append", default=[], type=_parse_field,
                    help="extra key=value (value parsed as JSON when it parses)")
    sub.add_parser("types", help="list the allowed error types")
    args = parser.parse_args()

    if args.command == "new-run":
        print(new_run_id(args.prefix))
        return 0
    if args.command == "types":
        print("\n".join(ERROR_TYPES))
        return 0
    if args.status == "error" and not args.error_type:
        parser.error("--status error needs --error-type")
    record = emit(args.event, status=args.status, error_type=args.error_type,
                  duration_ms=args.duration_ms, run_id=args.run_id, **dict(args.field))
    print(json.dumps({"written": record is not None}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
