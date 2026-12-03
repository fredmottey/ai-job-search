#!/usr/bin/env python3
"""Spaced-repetition scheduler for the interview question banks in Drills/banks/.

Cards are parsed from Markdown: `### <ID> · <title>` followed by `Q:`, `Follow-ups:`,
`Rubric:`, `Story:`, `Source:` blocks. State lives in Drills/state.json.

Commands:
  today [--new N] [--reviews N] [--track BE,DX]   cards to drill today (stable within a day)
  show ID [--full]                                    question only, or the whole card
  grade ID 1-4                                        1 missed, 2 shaky, 3 solid, 4 interview-ready
  stats                                               progress per track and box
  list [--track TI]                                   all card IDs and titles
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DRILLS = ROOT / "Drills"
BANKS = DRILLS / "banks"
STATE = DRILLS / "state.json"

# Leitner boxes: interval in days per box.
INTERVALS = {1: 1, 2: 2, 3: 4, 4: 8, 5: 16, 6: 32, 7: 64}
DEFAULTS = {
    "new_per_day": 3,
    "max_reviews": 6,
    # Share of new cards per track, keyed by card-ID prefix (e.g. {"BE": 4, "DX": 2}). Empty means
    # every track found in Drills/banks/ gets equal weight. To change it, edit settings.weights in
    # Drills/state.json (written on first run), matching the drill tracks in 01-candidate-profile.md.
    "weights": {},
}
HEADING = re.compile(r"^### (\S+) · (.+)$")
SECTION = re.compile(r"^## (.+)$")
KIND = {"C": "concept", "K": "coding", "D": "debugging", "S": "scenario", "SD": "design", "E": "experience"}


def today() -> dt.date:
    return dt.date.today()


def parse_cards() -> dict[str, dict]:
    cards: dict[str, dict] = {}
    for path in sorted(BANKS.glob("*.md")):
        current = None
        section = ""
        for line in path.read_text().splitlines():
            m = HEADING.match(line)
            if m:
                cid, title = m.groups()
                current = {"id": cid, "title": title, "file": path.name, "section": section, "lines": []}
                cards[cid] = current
                continue
            s = SECTION.match(line)
            if s:
                section = s.group(1)
                current = None
                continue
            if current is not None:
                current["lines"].append(line)
    for c in cards.values():
        c["track"] = c["id"].split("-")[0]
        kind_code = re.sub(r"\d+", "", c["id"].split("-")[1])
        c["kind"] = KIND.get(kind_code, kind_code)
        c["body"] = "\n".join(c["lines"]).strip()
        del c["lines"]
    return cards


def question_only(body: str) -> str:
    """Everything before the first hidden block."""
    cut = re.search(r"^(Follow-ups:|Rubric:|Story:|Source:)", body, re.M)
    return body[: cut.start()].strip() if cut else body


def load_state() -> dict:
    if STATE.exists():
        state = json.loads(STATE.read_text())
    else:
        state = {}
    state.setdefault("settings", {})
    for k, v in DEFAULTS.items():
        state["settings"].setdefault(k, v)
    state.setdefault("cards", {})
    return state


def save_state(state: dict) -> None:
    STATE.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n")


def interleave_new(candidates: list[dict], weights: dict[str, int], n: int) -> list[dict]:
    """Pick n unseen cards, spreading across tracks by weight and across kinds within a track."""
    by_track: dict[str, list[dict]] = {}
    for c in candidates:
        by_track.setdefault(c["track"], []).append(c)
    # Within a track, round-robin across kinds so a session mixes concept, coding, debugging, design.
    for t, lst in by_track.items():
        kinds: dict[str, list[dict]] = {}
        for c in lst:
            kinds.setdefault(c["kind"], []).append(c)
        mixed = []
        while any(kinds.values()):
            for k in list(kinds):
                if kinds[k]:
                    mixed.append(kinds[k].pop(0))
        by_track[t] = mixed
    picked: list[dict] = []
    credit = {t: 0.0 for t in by_track}
    while len(picked) < n and any(by_track.values()):
        for t in credit:
            credit[t] += weights.get(t, 1) if by_track[t] else 0
        t = max(credit, key=lambda k: credit[k] if by_track[k] else -1)
        if not by_track[t]:
            break
        credit[t] -= sum(weights.get(k, 1) for k in by_track if by_track[k])
        picked.append(by_track[t].pop(0))
    return picked


def cmd_today(args) -> None:
    cards = parse_cards()
    state = load_state()
    s = state["settings"]
    tracks = set(args.track.split(",")) if args.track else None
    t = today().isoformat()
    n_new = args.new if args.new is not None else s["new_per_day"]
    n_rev = args.reviews if args.reviews is not None else s["max_reviews"]

    def ok(c):
        return tracks is None or c["track"] in tracks

    reviewed_today = [cid for cid, st in state["cards"].items() if st.get("last") == t]
    introduced_today = [cid for cid, st in state["cards"].items() if st.get("first") == t]
    due = [
        cards[cid] for cid, st in state["cards"].items()
        if cid in cards and ok(cards[cid]) and st["due"] <= t and st.get("last") != t
    ]
    due.sort(key=lambda c: (state["cards"][c["id"]]["due"], state["cards"][c["id"]]["box"]))
    rev_left = max(0, n_rev - len([c for c in reviewed_today if c not in introduced_today]))
    due = due[:rev_left]
    unseen = [c for cid, c in cards.items() if cid not in state["cards"] and ok(c)]
    new_left = max(0, n_new - len(introduced_today))
    new = interleave_new(unseen, s["weights"], new_left)

    print(f"Drill for {t}: {len(due)} review, {len(new)} new "
          f"(done today: {len(reviewed_today)})")
    for label, lst in (("REVIEW", due), ("NEW", new)):
        for c in lst:
            box = state["cards"].get(c["id"], {}).get("box", "-")
            print(f"{label:6} {c['id']:8} box {box}  {c['kind']:10} {c['title']}")
    if not due and not new:
        print("Nothing due. Optional: `drill.py today --new 2` for extra new cards.")


def cmd_show(args) -> None:
    cards = parse_cards()
    c = cards.get(args.id)
    if not c:
        sys.exit(f"Unknown card {args.id}")
    print(f"{c['id']} · {c['title']}  [{c['file']} / {c['section']}]")
    print()
    print(c["body"] if args.full else question_only(c["body"]))


def cmd_grade(args) -> None:
    cards = parse_cards()
    if args.id not in cards:
        sys.exit(f"Unknown card {args.id}")
    if args.grade not in (1, 2, 3, 4):
        sys.exit("Grade must be 1 (missed), 2 (shaky), 3 (solid) or 4 (interview-ready)")
    state = load_state()
    t = today()
    st = state["cards"].get(args.id) or {"box": 1, "reps": 0, "lapses": 0, "first": t.isoformat(), "history": []}
    box = st["box"]
    if args.grade == 1:
        box, st["lapses"] = 1, st["lapses"] + 1
    elif args.grade == 2:
        box = max(1, box - 1) if st["reps"] else 1
    elif args.grade == 3:
        box = min(7, box + 1) if st["reps"] else 2
    else:
        box = min(7, box + 2) if st["reps"] else 3
    st.update(box=box, reps=st["reps"] + 1, last=t.isoformat(),
              due=(t + dt.timedelta(days=INTERVALS[box])).isoformat())
    st["history"].append({"date": t.isoformat(), "grade": args.grade})
    state["cards"][args.id] = st
    save_state(state)
    print(f"{args.id}: grade {args.grade}, box {box}, next due {st['due']}")


def cmd_stats(args) -> None:
    cards = parse_cards()
    state = load_state()
    t = today().isoformat()
    print(f"{'track':6}{'cards':>7}{'seen':>7}{'due':>6}{'box5+':>7}{'lapses':>8}")
    for track in sorted({c["track"] for c in cards.values()}):
        ids = [cid for cid, c in cards.items() if c["track"] == track]
        seen = [state["cards"][i] for i in ids if i in state["cards"]]
        due = sum(1 for s in seen if s["due"] <= t)
        strong = sum(1 for s in seen if s["box"] >= 5)
        lapses = sum(s["lapses"] for s in seen)
        print(f"{track:6}{len(ids):>7}{len(seen):>7}{due:>6}{strong:>7}{lapses:>8}")
    weak = sorted(
        ((cid, s) for cid, s in state["cards"].items() if s["lapses"] >= 2),
        key=lambda x: -x[1]["lapses"],
    )
    if weak:
        print("\nLeeches (missed 2+ times; candidates for a /teach lesson):")
        for cid, s in weak:
            title = cards[cid]["title"] if cid in cards else "?"
            print(f"  {cid:8} lapses {s['lapses']}  {title}")


def cmd_list(args) -> None:
    for cid, c in parse_cards().items():
        if args.track and c["track"] != args.track:
            continue
        print(f"{cid:8} {c['kind']:10} {c['title']}")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("today"); a.add_argument("--new", type=int); a.add_argument("--reviews", type=int); a.add_argument("--track")
    a.set_defaults(func=cmd_today)
    a = sub.add_parser("show"); a.add_argument("id"); a.add_argument("--full", action="store_true"); a.set_defaults(func=cmd_show)
    a = sub.add_parser("grade"); a.add_argument("id"); a.add_argument("grade", type=int); a.set_defaults(func=cmd_grade)
    a = sub.add_parser("stats"); a.set_defaults(func=cmd_stats)
    a = sub.add_parser("list"); a.add_argument("--track"); a.set_defaults(func=cmd_list)
    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
