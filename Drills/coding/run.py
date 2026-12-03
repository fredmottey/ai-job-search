#!/usr/bin/env python3
"""GCA practice runner. Mimics CodeSignal: sample tests show details,
hidden tests only show pass/fail, and every test has a 4 second limit.

Usage (from this folder):
  python3 run.py p08              # one problem
  python3 run.py p01 p04 p08 p11  # several
  python3 run.py --mock A         # a 4-question mock set (see README)
  python3 run.py p08 --reveal     # also show details of failed hidden tests
  python3 run.py --all --solutions  # self-check the reference solutions
"""
import argparse
import copy
import importlib.util
import signal
import sys
import time
import traceback
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TIME_LIMIT = 4.0  # seconds, CodeSignal's usual Python limit
MOCKS = {
    "A": ["p01", "p04", "p08", "p11"],
    "B": ["p02", "p05", "p09", "p12"],
    "C": ["p03", "p06", "p10", "p13"],
    "D": ["p01", "p06", "p07", "p14"],
}


class Timeout(Exception):
    pass


def _alarm(signum, frame):
    raise Timeout()


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def short(value, limit=200):
    text = repr(value)
    return text if len(text) <= limit else text[:limit] + f"... ({len(text)} chars)"


def call(fn, args):
    signal.signal(signal.SIGALRM, _alarm)
    signal.setitimer(signal.ITIMER_REAL, TIME_LIMIT)
    start = time.perf_counter()
    try:
        result = fn(*copy.deepcopy(args))
        return "ok", result, time.perf_counter() - start
    except Timeout:
        return "timeout", None, TIME_LIMIT
    except NotImplementedError:
        return "todo", None, 0.0
    except Exception as exc:  # noqa: BLE001
        tb = traceback.extract_tb(exc.__traceback__)[-1]
        return "error", f"{type(exc).__name__}: {exc} (line {tb.lineno})", 0.0
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)


def run_problem(pid, tests, solutions, use_solutions, reveal):
    files = sorted((ROOT / "problems").glob(f"{pid}_*.py"))
    if not files:
        print(f"{pid}: no problem file found")
        return 0, 0
    path = files[0]
    if use_solutions:
        fn = solutions.SOLUTIONS[pid]
    else:
        fn = load(path, path.stem).solution
    spec = tests.TESTS[pid]

    cases = [("sample", a, e) for a, e in spec["samples"]]
    cases += [("hidden", a, e) for a, e in spec["hidden"]]
    if "big" in spec:
        for args in spec["big"]():
            cases.append(("hidden", args, solutions.SOLUTIONS[pid](*copy.deepcopy(args))))

    print(f"\n== {path.name} ==")
    passed = 0
    hidden_pass = hidden_total = 0
    slowest = 0.0
    for i, (kind, args, expected) in enumerate(cases, 1):
        status, got, secs = call(fn, args)
        slowest = max(slowest, secs)
        if status == "todo":
            print("  not attempted (solution raises NotImplementedError)")
            return 0, len(cases)
        ok = status == "ok" and got == expected
        passed += ok
        if kind == "hidden":
            hidden_total += 1
            hidden_pass += ok
        if kind == "sample" or (reveal and not ok):
            label = f"  {kind} {i:>2}"
            if ok:
                print(f"{label}  PASS")
            else:
                print(f"{label}  FAIL  input={short(args)}")
                if status == "ok":
                    print(f"             expected={short(expected)}")
                    print(f"             got     ={short(got)}")
                elif status == "timeout":
                    print(f"             time limit exceeded ({TIME_LIMIT:.0f}s)")
                else:
                    print(f"             {got}")
        elif not ok:
            why = {"timeout": "time limit exceeded", "error": "runtime error"}.get(status, "wrong answer")
            print(f"  hidden {i:>2}  FAIL  ({why})")
    print(f"  hidden tests: {hidden_pass}/{hidden_total} passed")
    print(f"  total: {passed}/{len(cases)}   slowest test: {slowest:.2f}s")
    return passed, len(cases)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("ids", nargs="*", help="problem ids like p01")
    parser.add_argument("--mock", choices=sorted(MOCKS))
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--solutions", action="store_true", help="run reference solutions instead")
    parser.add_argument("--reveal", action="store_true", help="show details of failed hidden tests")
    opts = parser.parse_args()

    sys.dont_write_bytecode = True
    tests = load(ROOT / "tests.py", "gca_tests")
    solutions = load(ROOT / "solutions.py", "gca_solutions")

    ids = opts.ids
    if opts.mock:
        ids = MOCKS[opts.mock]
    if opts.all:
        ids = sorted(tests.TESTS)
    if not ids:
        parser.print_help()
        return 1

    grand = grand_total = 0
    for pid in ids:
        p, t = run_problem(pid, tests, solutions, opts.solutions, opts.reveal)
        grand += p
        grand_total += t
    if len(ids) > 1:
        print(f"\nOverall: {grand}/{grand_total} tests passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
