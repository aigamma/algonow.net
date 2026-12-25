"""Answer to the practice variation: hardest_pairs keeps at most per_query
pairs for each query, the ones with the smallest margins. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def hardest_pairs(scores, min_margin, per_query):
    """At most per_query pairs for each query: of the pairs that pass
    min_margin, the ones with the smallest margins."""
    if per_query < 1:
        raise ValueError("per_query must be at least 1")
    chosen = []
    for query, passages in scores.items():
        pairs = ranking_pairs({query: passages}, min_margin)
        pairs.sort(key=lambda pair: pair[3])        # smallest margin first; equal margins keep their order
        chosen += pairs[:per_query]
    return chosen
# --- answer ends ---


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
