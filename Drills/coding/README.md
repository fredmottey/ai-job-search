# Timed coding practice (online-assessment style)

14 problems in the style of CodeSignal's General Coding Assessment (GCA) and similar proctored
online assessments: 4 questions in 70 minutes, rising difficulty. Many companies send one of these
before the first interview. Most forbid outside help, including generative AI, during the real
test; practicing here beforehand is fine.

## How to use

```
cd Drills/coding
python3 run.py p01          # test one problem
python3 run.py --mock A     # test a full 4-question mock
python3 run.py p08 --reveal # see why a hidden test failed (CodeSignal won't show you this)
```

Edit `problems/pNN_*.py` and fill in `solution()`. Sample tests show details; hidden tests show
only pass/fail, and every test has a 4 second limit. Don't open `solutions.py` or `tests.py`
until you've tried a problem.

| Tier | Problems | What it tests | Target time |
|---|---|---|---|
| Q1 | p01 parity_changes, p02 zigzag, p03 word_edges | simple loops | 5 min |
| Q2 | p04 run_length, p05 first_appearance_counts, p06 windows_above | strings, counting, sliding window | 10 min |
| Q3 | p07 rotate_k, p08 gravity, p09 diagonal_sort, p10 spiral | 2D grids, careful indexing | 15 to 20 min |
| Q4 | p11 power_of_two_pairs, p12 subarrays_sum_k, p13 mirror_pairs, p14 longest_k_distinct | hash maps, prefix sums, O(n) thinking | 20 min |

Mocks (70 minute timer, one of each tier): **A** p01 p04 p08 p11 · **B** p02 p05 p09 p12 ·
**C** p03 p06 p10 p13 · **D** p01 p06 p07 p14

## Strategy on the day

1. Skim all 4 questions first (1 to 2 minutes). Q1 and Q2 should be quick wins.
2. If Q3 is a long simulation and Q4 looks familiar, do Q4 first.
3. Always submit something. Brute force on Q4 still passes the small hidden tests.
4. Before submitting, ask the SDET questions: empty input, a single element, duplicates,
   negative numbers, a 1 x n or n x 1 grid, the largest n in the constraints.
5. Read the constraints for the needed complexity: n up to 10^5 means O(n) or O(n log n).

## Python to have cold

`collections.Counter` / `defaultdict`, `zip(*grid)` (transpose), `grid[::-1]`, `enumerate`,
`sorted(xs, key=...)`, `str(x)[::-1]`, `"".join(parts)`, `bisect`, `heapq`,
`[[0] * cols for _ in range(rows)]` (never `[[0] * cols] * rows`).

## Test-day checklist

- Laptop with webcam, mic and headphones; no phone
- Government ID ready; sign in with the email on your application
- VPN off; close other apps and browser tabs
- Quiet room; water nearby
