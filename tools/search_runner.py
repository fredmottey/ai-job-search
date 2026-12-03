#!/usr/bin/env python3
"""Run /scrape's portal searches from a plan, with per-query telemetry and dedup.

/scrape Step 1b used to fire each portal CLI by hand, so nothing recorded which
query produced which job or how each call behaved. This runner takes a plan (a
JSON array the agent builds from search-queries.md each run), runs every entry
through its portal's documented CLI, and:

  * logs one `search.query` event per entry (exit code, duration, result count,
    degraded-field and rate-limit flags) and one `scrape.run` summary event,
  * tags every hit with portal, source ("cli"), its query label and the run id,
  * deduplicates the pool exactly as `scrape_state.py candidates` does, logs a
    `search.dedup` event per query (hits / new / already seen / applied /
    repeated), and writes the same {"selected": [...], counts...} document.

Plan entry:
    {"portal": "linkedin-search", "label": "Senior SDET | US remote",
     "args": ["-q", "Senior SDET", "-l", "United States", "--remote", "remote",
              "--jobage", "14", "-n", "20"]}

`portal` must name an installed skill under .agents/skills/ whose SKILL.md is
not `enabled: false`; the runner builds the command itself
(`bun run .agents/skills/<portal>/cli/src/cli.ts search <args> --format json`),
so a plan can never run anything but a documented portal search.

Usage:
    python3 tools/search_runner.py --plan PLAN.json --out POOL.json --candidates CAND.json
"""

import argparse
import json
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import telemetry  # noqa: E402
from rank_state import STATE, TRACKER, load_state, norm, tracker_pairs  # noqa: E402
from scrape_state import identity, select  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / ".agents" / "skills"
PORTAL_NAME = re.compile(r"^[a-z0-9][a-z0-9-]*$")
FORBIDDEN_ARGS = {"--format"}
DEFAULT_TIMEOUT = 240
DEFAULT_WORKERS = 6
RATE_LIMIT = re.compile(r"\b429\b|rate.?limit|too many requests", re.I)
MARKUP = re.compile(r"&(amp|lt|gt|quot|#\d+);|<[a-z/][^>]*>", re.I)


def portal_enabled(portal: str) -> bool:
    skill = SKILLS / portal / "SKILL.md"
    try:
        head = skill.read_text(encoding="utf-8").split("---", 2)
    except OSError:
        return False
    front = head[1] if len(head) > 2 else ""
    return not re.search(r"^\s*enabled:\s*false\s*(#.*)?$", front, re.M)


def validate_plan(plan) -> list[dict]:
    if not isinstance(plan, list) or not plan:
        raise ValueError("plan must be a non-empty JSON array")
    out = []
    for i, item in enumerate(plan):
        if not isinstance(item, dict):
            raise ValueError(f"plan entry {i + 1} is not an object")
        portal, label, args = item.get("portal"), item.get("label"), item.get("args", [])
        if not isinstance(portal, str) or not PORTAL_NAME.match(portal):
            raise ValueError(f"plan entry {i + 1}: bad portal {portal!r}")
        if not (SKILLS / portal / "cli" / "src" / "cli.ts").is_file():
            raise ValueError(f"plan entry {i + 1}: portal {portal!r} has no CLI under .agents/skills/")
        if not isinstance(label, str) or not label.strip():
            raise ValueError(f"plan entry {i + 1}: needs a non-empty label")
        if not isinstance(args, list) or not all(isinstance(a, str) for a in args):
            raise ValueError(f"plan entry {i + 1}: args must be a list of strings")
        if FORBIDDEN_ARGS & set(args):
            raise ValueError(f"plan entry {i + 1}: do not pass --format; the runner adds it")
        out.append({"portal": portal, "label": label.strip(), "args": args})
    return out


def degraded(results: list) -> list[str]:
    flags = []
    if results and all(not str(r.get("company") or "").strip() for r in results):
        flags.append("company_null_all")
    if any(not str(r.get("title") or "").strip() for r in results):
        flags.append("title_empty_some")
    if any(MARKUP.search(str(r.get("title") or "")) for r in results):
        flags.append("title_markup")
    return flags


def run_one(item: dict, run_id: str, timeout: int) -> dict:
    cli = f".agents/skills/{item['portal']}/cli/src/cli.ts"
    cmd = ["bun", "run", cli, "search", *item["args"], "--format", "json"]
    start = time.monotonic()
    out = {"item": item, "results": [], "exit_code": None, "status": "ok", "error_type": None, "flags": []}
    stderr = ""
    try:
        proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
        out["exit_code"] = proc.returncode
        stderr = proc.stderr or ""
        if proc.returncode != 0:
            out["status"] = "error"
            out["error_type"] = "rate_limited" if RATE_LIMIT.search(stderr + proc.stdout) else "cli_exit"
        else:
            try:
                data = json.loads(proc.stdout)
                results = data.get("results", []) if isinstance(data, dict) else data
                if not isinstance(results, list):
                    raise ValueError
                out["results"] = [r for r in results if isinstance(r, dict)]
            except (json.JSONDecodeError, ValueError):
                out["status"] = "error"
                out["error_type"] = "bad_output"
    except subprocess.TimeoutExpired:
        out["status"], out["error_type"] = "error", "timeout"
    except OSError as exc:
        out["status"], out["error_type"] = "error", "cli_exit"
        stderr = str(exc)
    out["duration_ms"] = (time.monotonic() - start) * 1000
    out["flags"] = degraded(out["results"])
    if out["status"] == "ok" and out["flags"]:
        out["status"], out["error_type"] = "error", "degraded_fields"
    out["stderr_head"] = " ".join(stderr.split())[:200] or None
    telemetry.emit(
        "search.query", run_id=run_id, status=out["status"], error_type=out["error_type"],
        duration_ms=out["duration_ms"], portal=item["portal"], query=item["label"],
        args=item["args"], exit_code=out["exit_code"], result_count=len(out["results"]),
        empty=out["status"] == "ok" and not out["results"], degraded_flags=out["flags"],
        stderr_head=out["stderr_head"] if out["status"] == "error" else None,
    )
    return out


def key_of(hit: dict):
    try:
        return identity(hit)
    except ValueError:
        return None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--plan", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True, help="pooled, tagged search hits")
    parser.add_argument("--candidates", type=Path, required=True, help="dedup result, same shape as scrape_state candidates")
    parser.add_argument("--run-id", help="reuse a run id (default: a fresh scrape-... id)")
    parser.add_argument("--timeout", type=int, default=DEFAULT_TIMEOUT, help="seconds per CLI call")
    parser.add_argument("--workers", type=int, default=DEFAULT_WORKERS)
    args = parser.parse_args()

    try:
        plan = validate_plan(json.loads(args.plan.read_text(encoding="utf-8")))
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"search_runner: {exc}", file=sys.stderr)
        return 1

    run_id = args.run_id or telemetry.new_run_id("scrape")
    started = time.monotonic()
    skipped = sorted({p["portal"] for p in plan if not portal_enabled(p["portal"])})
    for portal in skipped:
        telemetry.emit("search.portal_skipped", run_id=run_id, status="skipped", portal=portal, reason="enabled: false")
    runnable = [p for p in plan if p["portal"] not in skipped]

    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        outcomes = list(pool.map(lambda it: run_one(it, run_id, args.timeout), runnable))

    # Pool every hit, tagged; remember every query label that returned each posting.
    pooled, seen_by = [], {}
    for o in outcomes:
        for r in o["results"]:
            hit = dict(r)
            hit.pop("description", None)
            hit.update({"portal": o["item"]["portal"], "source": "cli", "query": o["item"]["label"], "run_id": run_id})
            pooled.append(hit)
            k = key_of(hit)
            if k:
                for part in k:
                    seen_by.setdefault(part, [])
                    if hit["query"] not in seen_by[part]:
                        seen_by[part].append(hit["query"])

    # Dedup the whole pool once (identical to `scrape_state.py candidates`).
    if STATE.exists():
        _doc, seen = load_state(STATE)
    else:
        seen = {}
    tracker = tracker_pairs(TRACKER)
    selected, counts = select(pooled, seen, tracker)
    for hit in selected:
        url, pair = identity(hit)
        hit["queries"] = sorted(set(seen_by.get(url, []) + seen_by.get(pair, [])))

    # Per-query dedup attribution, replaying select()'s order so the first
    # query to surface a posting is credited with it.
    seen_urls = {e["url"].rstrip("/") for e in seen.values() if isinstance(e, dict) and isinstance(e.get("url"), str)}
    seen_pairs = {(norm(e.get("company")), norm(e.get("title"))) for e in seen.values() if isinstance(e, dict)}
    per_query: dict[tuple, dict] = {}
    batch_urls, batch_pairs = set(), set()
    for hit in pooled:
        q = per_query.setdefault((hit["portal"], hit["query"]), {"hits": 0, "new": 0, "already_seen": 0,
                                                                    "already_applied": 0, "repeated_in_batch": 0, "invalid": 0})
        q["hits"] += 1
        k = key_of(hit)
        if not k:
            q["invalid"] += 1
            continue
        url, pair = k
        if url in seen_urls or pair in seen_pairs:
            q["already_seen"] += 1
        elif pair in tracker:
            q["already_applied"] += 1
        elif url in batch_urls or pair in batch_pairs:
            q["repeated_in_batch"] += 1
        else:
            q["new"] += 1
            batch_urls.add(url)
            batch_pairs.add(pair)
    for (portal, label), c in per_query.items():
        telemetry.emit("search.dedup", run_id=run_id, portal=portal, query=label, **c)

    failures = [o for o in outcomes if o["status"] == "error"]
    summary = {
        "run_id": run_id,
        "queries": len(runnable),
        "skipped_portals": skipped,
        "failed_queries": len(failures),
        "hits": len(pooled),
        "selected": len(selected),
        "already_seen": counts["already_seen"],
        "already_applied": counts["already_applied"],
        "repeated_in_batch": counts["repeated_in_batch"],
        "invalid": len(counts["invalid"]),
    }
    telemetry.emit("scrape.run", run_id=run_id, status="ok",
                   duration_ms=(time.monotonic() - started) * 1000, **{k: v for k, v in summary.items() if k != "run_id"})

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps({"run_id": run_id, "results": pooled}, ensure_ascii=False), encoding="utf-8")
    args.candidates.parent.mkdir(parents=True, exist_ok=True)
    args.candidates.write_text(json.dumps({"run_id": run_id, "selected": selected, **counts}, ensure_ascii=False), encoding="utf-8")

    print(json.dumps({
        **summary,
        "per_query": [
            {"portal": o["item"]["portal"], "query": o["item"]["label"], "status": o["status"],
             "error_type": o["error_type"], "results": len(o["results"]), "ms": int(o["duration_ms"]),
             "flags": o["flags"], **({"stderr_head": o["stderr_head"]} if o["status"] == "error" else {})}
            for o in outcomes
        ],
    }, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
