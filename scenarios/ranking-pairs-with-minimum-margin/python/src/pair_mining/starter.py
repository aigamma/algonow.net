"""Practice: change one behavior of the worked example.

The first query has five passages and the second has three, so even with a
margin the first supplies 8 pairs and the second 2. Write hardest_pairs: it
keeps at most per_query pairs for each query, and of the pairs that pass the
margin it keeps the ones with the smallest margins, because those are the
ones a student is most likely to get wrong.

Hint: ranking_pairs works on any dictionary, including one with a single
query: ranking_pairs({query: passages}, min_margin). Call it once per query.
Sort the list it returns by margin, which is the item at position 3 of each
pair, with pairs.sort(key=...), and add the first per_query of them to the
result with a slice.

Expected: with at most 3 pairs for each query, q1 keeps the pairs with
margins 0.35, 0.37, and 0.38, and q2 keeps both of its pairs.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys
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


def hardest_pairs(scores, min_margin, per_query):
    """Your change goes here: at most per_query pairs for each query, the
    ones with the smallest margins among those that pass min_margin."""
    return ranking_pairs(scores, min_margin)


if __name__ == "__main__":
    chosen = hardest_pairs(SCORES, MIN_MARGIN, 3)
    wanted = [("q1", "p4", "p1", 0.35), ("q1", "p2", "p1", 0.37), ("q1", "p4", "p5", 0.38), ("q2", "p7", "p6", 0.4), ("q2", "p7", "p8", 0.42)]
    if chosen != wanted:
        print(f"NOT OK: expected 3 pairs for q1 with margins 0.35, 0.37, 0.38 and 2 for q2; got {len(chosen)} pairs")
        print("For each query on its own, sort the pairs by margin and keep the first per_query of them.")
        sys.exit(1)

    print("at most 3 pairs for each query, the smallest margins first")
    print(f"{'query':<7}{'better':<8}{'worse':<7}{'margin'}")
    for query, better, worse, margin in chosen:
        print(f"{query:<7}{better:<8}{worse:<7}{margin:.2f}")
    for query in SCORES:
        capped = len(hardest_pairs({query: SCORES[query]}, MIN_MARGIN, 3))
        before = len(ranking_pairs({query: SCORES[query]}, MIN_MARGIN))
        print(f"{query}: {capped} pairs, where the margin alone kept {before}")

    assert len(hardest_pairs(SCORES, MIN_MARGIN, 99)) == len(ranking_pairs(SCORES, MIN_MARGIN)), "a limit nothing reaches keeps every pair"
    print("\nOK")
