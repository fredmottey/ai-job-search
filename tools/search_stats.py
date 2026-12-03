#!/usr/bin/env python3
"""Compute the Search Stats tab for /html-report from local data only.

Reads telemetry/events.jsonl (written by tools/telemetry.py), the scraper
history (job_scraper/seen_jobs.json) and the application tracker, and prints
one JSON document with five sections, in priority order:

  token_efficiency  Claude Code tokens/cost per run and per job (needs the
                    Phase 2 relay's local copy; reported unavailable until then)
  errors            error rates by step, error type and portal; durations
  query_quality     per portal x query: yield, duplicate share, out-of-area
                    share, share scoring 60+, applications; prune/noisy flags
  funnel            per portal, backfilled from the whole history
  scorer            score vs outcome, quick-fit vs rank disagreement, re-score drift

Nothing here leaves the machine: the tab is rendered into the offline report.

Usage:
    python3 tools/search_stats.py            # JSON on stdout
    python3 tools/search_stats.py --text     # short terminal summary
"""

import argparse
import csv
import json
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import telemetry  # noqa: E402
from rank_state import STATE, TRACKER, norm  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OTEL_COPY = ROOT / "telemetry" / "otel"
GOOD = 60
PRUNE_MIN_RUNS = 3
NOISY_SHARE = 0.8
NOISY_MIN_HITS = 5
ENGAGED = {"interview", "offer", "hired", "offer_declined"}


def load_seen() -> dict:
    try:
        doc = json.loads(STATE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    seen = doc.get("seen", {}) if isinstance(doc, dict) else {}
    return {k: v for k, v in seen.items() if isinstance(v, dict)}


def load_tracker() -> dict:
    """(company, role) normalised -> status, for rows that were actually sent."""
    out = {}
    try:
        with open(TRACKER, encoding="utf-8", newline="") as fh:
            for row in csv.DictReader(fh):
                status = (row.get("status") or "").strip().replace(" ", "_")
                if status and status != "drafted":
                    out[(norm(row.get("company")), norm(row.get("role")))] = status
    except OSError:
        pass
    return out


def pct(n, d):
    return None if not d else round(100.0 * n / d, 1)


def p95(values):
    if not values:
        return None
    values = sorted(values)
    return values[min(len(values) - 1, int(round(0.95 * (len(values) - 1))))]


def errors_section(events):
    by_step = defaultdict(lambda: {"events": 0, "errors": 0, "types": Counter()})
    portal = defaultdict(lambda: {"queries": 0, "errors": 0, "empty": 0, "durations": [], "types": Counter()})
    for e in events:
        name = e["event"]
        if name in ("scrape.run", "rank.run", "search.dedup"):
            continue  # summaries and counts, not attempts
        step = by_step[name]
        step["events"] += 1
        if e.get("status") == "error":
            step["errors"] += 1
            step["types"][e.get("error_type") or "unclassified"] += 1
        if name == "search.query":
            p = portal[e.get("portal") or "?"]
            p["queries"] += 1
            if e.get("duration_ms") is not None:
                p["durations"].append(e["duration_ms"])
            if e.get("empty"):
                p["empty"] += 1
            if e.get("status") == "error":
                p["errors"] += 1
                p["types"][e.get("error_type") or "unclassified"] += 1
    return {
        "by_step": {
            k: {"events": v["events"], "errors": v["errors"], "error_rate_pct": pct(v["errors"], v["events"]),
                "by_type": dict(v["types"].most_common())}
            for k, v in sorted(by_step.items())
        },
        "search_by_portal": {
            k: {"queries": v["queries"], "error_rate_pct": pct(v["errors"], v["queries"]),
                "empty_rate_pct": pct(v["empty"], v["queries"]),
                "median_ms": int(statistics.median(v["durations"])) if v["durations"] else None,
                "p95_ms": p95(v["durations"]), "by_type": dict(v["types"].most_common())}
            for k, v in sorted(portal.items())
        },
        "runs": [
            {k: e.get(k) for k in ("ts", "run_id", "queries", "failed_queries", "hits", "selected", "duration_ms")}
            for e in events if e["event"] == "scrape.run"
        ][-20:],
    }


def job_queries(entry):
    qs = entry.get("queries")
    if isinstance(qs, list) and qs:
        return [q for q in qs if isinstance(q, str)]
    q = entry.get("query")
    return [q] if isinstance(q, str) and q else []


def is_good(entry):
    s = entry.get("rank_score")
    return isinstance(s, (int, float)) and s >= GOOD


def applied_status(entry, tracker):
    return tracker.get((norm(entry.get("company")), norm(entry.get("title"))))


def query_section(events, seen, tracker):
    q = defaultdict(lambda: {"runs": set(), "hits": 0, "new": 0, "already_seen": 0, "repeated_in_batch": 0,
                             "already_applied": 0, "stored": 0, "out_of_area": 0, "ranked": 0, "good": 0,
                             "applied": 0, "fit": Counter()})
    for e in events:
        if e["event"] != "search.dedup":
            continue
        row = q[(e.get("portal") or "?", e.get("query") or "?")]
        row["runs"].add(e.get("run_id"))
        for f in ("hits", "new", "already_seen", "repeated_in_batch", "already_applied"):
            row[f] += int(e.get(f) or 0)
    for entry in seen.values():
        for label in job_queries(entry):
            row = q[(entry.get("portal") or "?", label)]
            row["stored"] += 1
            row["fit"][entry.get("fit") or "?"] += 1
            if entry.get("skip_reason") == "location":
                row["out_of_area"] += 1
            if entry.get("rank_score") is not None:
                row["ranked"] += 1
            if is_good(entry):
                row["good"] += 1
            if applied_status(entry, tracker):
                row["applied"] += 1
    out = []
    for (portal, label), r in q.items():
        runs = len({x for x in r["runs"] if x})
        dup = r["already_seen"] + r["repeated_in_batch"]
        noisy_share = (dup + r["out_of_area"]) / r["hits"] if r["hits"] else None
        flags = []
        if runs >= PRUNE_MIN_RUNS and r["good"] == 0:
            flags.append("prune_candidate")
        if r["hits"] >= NOISY_MIN_HITS and noisy_share is not None and noisy_share > NOISY_SHARE:
            flags.append("noisy")
        out.append({
            "portal": portal, "query": label, "runs": runs, "hits": r["hits"],
            "new_pct": pct(r["new"], r["hits"]), "duplicate_pct": pct(dup, r["hits"]),
            "out_of_area_pct": pct(r["out_of_area"], r["stored"]), "stored": r["stored"],
            "fit_mix": dict(r["fit"]), "ranked": r["ranked"], "good_60_plus": r["good"],
            "good_pct_of_ranked": pct(r["good"], r["ranked"]), "applied": r["applied"], "flags": flags,
        })
    out.sort(key=lambda x: (-x["good_60_plus"], -(x["hits"] or 0)))
    return {"note": "Query-level data starts with the first /scrape through tools/search_runner.py; "
                    "earlier jobs carry no query.", "queries": out}


def funnel_section(seen, tracker):
    p = defaultdict(lambda: {"stored": 0, "fit": Counter(), "status": Counter(), "ranked": 0, "good": 0,
                             "applied": 0, "engaged": 0})
    for entry in seen.values():
        row = p[entry.get("portal") or "(unrecorded)"]
        row["stored"] += 1
        row["fit"][entry.get("fit") or "?"] += 1
        row["status"][entry.get("status") or "?"] += 1
        if entry.get("rank_score") is not None:
            row["ranked"] += 1
        if is_good(entry):
            row["good"] += 1
        st = applied_status(entry, tracker)
        if st:
            row["applied"] += 1
            if st in ENGAGED:
                row["engaged"] += 1
    return {
        k: {"stored": v["stored"], "fit_mix": dict(v["fit"]), "status_mix": dict(v["status"]),
            "ranked": v["ranked"], "good_60_plus": v["good"], "good_pct_of_stored": pct(v["good"], v["stored"]),
            "applied": v["applied"], "interview_or_better": v["engaged"]}
        for k, v in sorted(p.items(), key=lambda kv: -kv[1]["stored"])
    }


def scorer_section(events, seen, tracker):
    groups = defaultdict(list)
    disagree = Counter()
    for entry in seen.values():
        s = entry.get("rank_score")
        if not isinstance(s, (int, float)):
            continue
        st = applied_status(entry, tracker)
        groups["interview_or_better" if st in ENGAGED else "applied" if st else "not_applied"].append(s)
        fit = entry.get("fit")
        if fit == "high" and s < 45:
            disagree["high_fit_scored_under_45"] += 1
        elif fit == "low" and s >= GOOD:
            disagree["low_fit_scored_60_plus"] += 1
        elif fit == "medium" and s >= 75:
            disagree["medium_fit_scored_75_plus"] += 1
    drifts = [abs(e["score"] - e["previous_score"]) for e in events
              if e["event"] == "rank.job" and isinstance(e.get("score"), (int, float))
              and isinstance(e.get("previous_score"), (int, float))]
    return {
        "score_by_outcome": {k: {"n": len(v), "mean": round(statistics.mean(v), 1),
                                 "median": statistics.median(v)} for k, v in groups.items()},
        "quick_fit_disagreement": dict(disagree),
        "rescore_drift": {"n": len(drifts), "mean_abs": round(statistics.mean(drifts), 1) if drifts else None,
                          "max_abs": max(drifts) if drifts else None},
    }


def token_section():
    if not OTEL_COPY.exists() or not any(OTEL_COPY.glob("*.jsonl")):
        return {"available": False,
                "note": "Claude Code token/cost data arrives with Phase 2 (the cj launcher and local relay). "
                        "Until then Grafana-side and local token panels are empty."}
    return {"available": False, "note": "Relay copy found; the parser lands once real export lines exist to test against."}


def build():
    events = telemetry.read_events()
    seen = load_seen()
    tracker = load_tracker()
    return {
        "generated_from": {"events": len(events), "jobs": len(seen), "applications": len(tracker)},
        "token_efficiency": token_section(),
        "errors": errors_section(events),
        "query_quality": query_section(events, seen, tracker),
        "funnel": funnel_section(seen, tracker),
        "scorer": scorer_section(events, seen, tracker),
    }


def text_summary(doc) -> str:
    lines = [f"Search stats: {doc['generated_from']['jobs']} jobs, {doc['generated_from']['events']} events, "
             f"{doc['generated_from']['applications']} applications"]
    for step, v in doc["errors"]["by_step"].items():
        lines.append(f"  {step}: {v['errors']}/{v['events']} errors ({v['error_rate_pct']}%) {v['by_type'] or ''}")
    flagged = [q for q in doc["query_quality"]["queries"] if q["flags"]]
    for q in flagged:
        lines.append(f"  flag {','.join(q['flags'])}: {q['portal']} / {q['query']}")
    for portal, v in list(doc["funnel"].items())[:8]:
        lines.append(f"  {portal}: {v['stored']} stored, {v['good_60_plus']} scored 60+, {v['applied']} applied")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--text", action="store_true", help="short terminal summary instead of JSON")
    args = parser.parse_args()
    doc = build()
    print(text_summary(doc) if args.text else json.dumps(doc, ensure_ascii=False, indent=1, default=str))
    return 0


if __name__ == "__main__":
    sys.exit(main())
