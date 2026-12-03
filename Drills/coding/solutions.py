"""Reference solutions for the GCA practice set.

Don't read these until you've attempted a problem. The runner uses them to
compute expected answers for the large hidden tests and to self-check.
"""
from collections import Counter, defaultdict


# ---------- Q1 tier ----------

def parity_changes(numbers):
    return sum(1 for a, b in zip(numbers, numbers[1:]) if (a - b) % 2)


def zigzag(numbers):
    return [
        1 if (a < b > c) or (a > b < c) else 0
        for a, b, c in zip(numbers, numbers[1:], numbers[2:])
    ]


def word_edges(sentence):
    return sum(1 for w in sentence.split() if w[0].lower() == w[-1].lower())


# ---------- Q2 tier ----------

def run_length(s):
    out = []
    i = 0
    while i < len(s):
        j = i
        while j < len(s) and s[j] == s[i]:
            j += 1
        n = j - i
        out.append(s[i] if n == 1 else f"{s[i]}{n}")
        i = j
    return "".join(out)


def first_appearance_counts(numbers):
    counts = Counter(numbers)  # dicts keep first-insertion order
    return [[v, c] for v, c in counts.items()]


def windows_above(nums, k, threshold):
    target = threshold * k  # compare sums, avoid float averages
    window = sum(nums[:k])
    count = 1 if window >= target else 0
    for i in range(k, len(nums)):
        window += nums[i] - nums[i - k]
        if window >= target:
            count += 1
    return count


# ---------- Q3 tier ----------

def rotate_k(matrix, k):
    m = [row[:] for row in matrix]
    for _ in range(k % 4):
        m = [list(row) for row in zip(*m[::-1])]
    return m


def gravity(grid):
    rows, cols = len(grid), len(grid[0])
    out = [list(r) for r in grid]
    for c in range(cols):
        land = rows - 1  # lowest free cell in the current segment
        for r in range(rows - 1, -1, -1):
            ch = grid[r][c]
            if ch == "*":
                land = r - 1
            elif ch == "#":
                out[r][c] = "."
                out[land][c] = "#"
                land -= 1
    return ["".join(r) for r in out]


def diagonal_sort(matrix):
    diags = defaultdict(list)
    for r, row in enumerate(matrix):
        for c, v in enumerate(row):
            diags[r - c].append(v)
    for d in diags.values():
        d.sort(reverse=True)  # pop() from the end yields smallest first
    out = [row[:] for row in matrix]
    for r in range(len(matrix)):
        for c in range(len(matrix[0])):
            out[r][c] = diags[r - c].pop()
    return out


def spiral(matrix):
    out = []
    top, bottom, left, right = 0, len(matrix) - 1, 0, len(matrix[0]) - 1
    while top <= bottom and left <= right:
        for c in range(left, right + 1):
            out.append(matrix[top][c])
        top += 1
        for r in range(top, bottom + 1):
            out.append(matrix[r][right])
        right -= 1
        if top <= bottom:
            for c in range(right, left - 1, -1):
                out.append(matrix[bottom][c])
            bottom -= 1
        if left <= right:
            for r in range(bottom, top - 1, -1):
                out.append(matrix[r][left])
            left += 1
    return out


# ---------- Q4 tier ----------

def power_of_two_pairs(numbers):
    seen = Counter()
    total = 0
    powers = [1 << p for p in range(32)]
    for x in numbers:
        for p in powers:
            total += seen.get(p - x, 0)
        seen[x] += 1
    return total


def subarrays_sum_k(nums, k):
    seen = Counter({0: 1})
    s = total = 0
    for x in nums:
        s += x
        total += seen[s - k]
        seen[s] += 1
    return total


def mirror_pairs(numbers):
    seen = Counter()
    total = 0
    for x in numbers:
        key = x - int(str(x)[::-1])
        total += seen[key]
        seen[key] += 1
    return total


def longest_k_distinct(nums, k):
    counts = Counter()
    left = best = 0
    for right, x in enumerate(nums):
        counts[x] += 1
        while len(counts) > k:
            counts[nums[left]] -= 1
            if counts[nums[left]] == 0:
                del counts[nums[left]]
            left += 1
        best = max(best, right - left + 1)
    return best


SOLUTIONS = {
    "p01": parity_changes,
    "p02": zigzag,
    "p03": word_edges,
    "p04": run_length,
    "p05": first_appearance_counts,
    "p06": windows_above,
    "p07": rotate_k,
    "p08": gravity,
    "p09": diagonal_sort,
    "p10": spiral,
    "p11": power_of_two_pairs,
    "p12": subarrays_sum_k,
    "p13": mirror_pairs,
    "p14": longest_k_distinct,
}
