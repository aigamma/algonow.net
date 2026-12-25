"""Worked example: build ranking pairs from teacher scores, with a margin.

Orbit distills a slow reranker (the teacher) into a fast retriever (the
student) by showing the student pairs of passages and which of the two the
teacher scored higher. What shipped used every pair of passages of every
query. But the teacher's scores move by up to 0.03 between two runs, so two
passages whose scores are 0.02 apart can come out in either order: on those
pairs the student was trained to reproduce noise. This file builds every pair
once, the better passage first, and keeps the pairs with a real difference.

Input: the teacher's score for eight passages of two queries, inline.
Output: every pair with its margin, which ones are kept, and the counts.
Run alone: python solution.py
"""
from itertools import combinations

# For each query, the passages that were scored for it: (passage id, teacher score).
SCORES = {
    "q1": [("p1", 0.55), ("p2", 0.92), ("p3", 0.10), ("p4", 0.90), ("p5", 0.52)],
    "q2": [("p6", 0.40), ("p7", 0.80), ("p8", 0.38)],
}
WOBBLE = 0.03           # how far one teacher score moves between two runs
MIN_MARGIN = 0.10       # keep a pair only when its scores differ by at least this


def ranking_pairs(scores, min_margin):
    """For every query, every pair of its passages whose teacher scores differ
    by at least min_margin: (query, better passage, worse passage, margin)."""
    if min_margin < 0:
        raise ValueError("min_margin must not be negative")
    pairs = []
    for query, passages in scores.items():
        ranked = sorted(passages, key=lambda passage: (-passage[1], passage[0]))
        for (better, high), (worse, low) in combinations(ranked, 2):
            margin = round(high - low, 6)           # 0.5 - 0.4 is 0.09999999999999998 without this
            if margin >= min_margin:
                pairs.append((query, better, worse, margin))
    return pairs


if __name__ == "__main__":
    passages = 0
    for query in SCORES:
        passages += len(SCORES[query])
    print(f"{len(SCORES)} queries, {passages} passages with a teacher score each")

    every_pair = ranking_pairs(SCORES, 0.0)         # what shipped: no margin at all
    kept = ranking_pairs(SCORES, MIN_MARGIN)
    print(f"\n{'query':<7}{'better':<8}{'worse':<7}{'margin'}")
    for pair in every_pair:
        query, better, worse, margin = pair
        note = "" if pair in kept else f"   left out: under {MIN_MARGIN:.2f}"
        print(f"{query:<7}{better:<8}{worse:<7}{margin:.2f}{note}")

    print(f"\n{len(every_pair)} pairs in all, and what shipped trained on every one")
    print(f"{len(kept)} have a margin of at least {MIN_MARGIN:.2f}; {len(every_pair) - len(kept)} are left out")
    for query in SCORES:
        before = 0
        after = 0
        for pair in every_pair:
            if pair[0] == query:
                before += 1
                if pair in kept:
                    after += 1
        print(f"  {query}: {after} of {before}")
    shaky = 0
    for query, better, worse, margin in every_pair:
        if margin < 2 * WOBBLE:
            shaky += 1
    print(f"pairs that a second run of the teacher could turn around (margin under {2 * WOBBLE:.2f}): {shaky}")

    try:
        ranking_pairs(SCORES, -0.1)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert len(every_pair) == 13 and len(kept) == 10
    for query, better, worse, margin in kept:
        assert margin >= 2 * WOBBLE, "no kept pair can be turned around by the wobble"
    assert ("q1", "p2", "p4", 0.02) in every_pair and ("q1", "p2", "p4", 0.02) not in kept
    print("\nOK")
