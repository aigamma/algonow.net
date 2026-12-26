"""Practice: change one behavior of the worked example.

The judges graded the pages that the old ranker had found. The new ranker
also returns pages that nobody judged, and the worked example counts each
of them as grade 0, which may be unfair. Write ndcg_judged_only: take every
page that nobody judged out of the ranking first, and score what is left.

Hint: go through the whole ranking, not only its first k results, and
collect the pages that are in judged. Then call ndcg on that list. A judged
page that stood below a page nobody judged moves up one place.

Expected: for the third query the new ranker goes from 0.68 to 0.78, and
for the fourth from 0.63 to 0.80.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

# Each query: its text, the grades of the pages that were judged, and the top five of the old and of the new ranker.
QUERIES = [
    ("how long do refunds take", {"a": 2, "b": 1, "c": 1, "d": 0, "e": 0, "f": 0}, ["a", "b", "d", "e", "f"], ["b", "c", "d", "a", "e"]),
    ("reset my password", {"a": 2, "b": 1, "c": 0, "d": 0, "e": 0}, ["a", "c", "b", "d", "e"], ["b", "c", "a", "d", "e"]),
    ("export my data", {"a": 2, "b": 2, "c": 1, "d": 0, "e": 0, "f": 0}, ["a", "b", "d", "c", "e"], ["c", "x1", "a", "d", "b"]),
    ("change the invoice address", {"a": 2, "b": 1, "c": 0, "d": 0, "e": 0}, ["c", "d", "e", "b", "a"], ["b", "x2", "x3", "a", "c"]),
]
K = 5                                   # how many results count


def gain(grade):
    """What a result is worth: 0, 1, or 3 for a grade of 0, 1, or 2."""
    return 2 ** grade - 1


def dcg(grades):
    """The gains of a list of grades, each divided by a discount that grows
    with its rank, added up."""
    total = 0.0
    for rank, grade in enumerate(grades, start=1):
        total += gain(grade) / math.log2(rank + 1)
    return total


def ndcg(ranking, judged, k):
    """How close the first k results come to the best possible first k, from
    0 to 1. A result that nobody judged counts as grade 0."""
    if k < 1:
        raise ValueError("k must be at least 1")
    best = dcg(sorted(judged.values(), reverse=True)[:k])
    if best == 0:
        raise ValueError("no judged page is relevant, so there is no best ranking to compare with")
    grades = []
    for page in ranking[:k]:
        grades.append(judged.get(page, 0))
    return dcg(grades) / best


def mean(values):
    return sum(values) / len(values)


def ndcg_judged_only(ranking, judged, k):
    """Your change goes here. As shipped it is the ndcg of the worked
    example, which counts a page that nobody judged as grade 0."""
    return ndcg(ranking, judged, k)


if __name__ == "__main__":
    text, judged, old, new = QUERIES[2]
    third = ndcg_judged_only(new, judged, K)
    if round(third, 2) != 0.78:
        print(f"NOT OK: without the page nobody judged, the new ranker scores 0.78 for the third query; got {third:.2f}")
        print("Collect the pages of the ranking that are in judged, and score that list.")
        sys.exit(1)
    moved = ndcg_judged_only(["x", "y", "a"], {"a": 2, "b": 0}, 1)
    if moved != 1.0:
        print(f"NOT OK: when the two pages above it were never judged, a page of grade 2 is the first result that counts; got {moved:.2f} at k = 1")
        print("Go through the whole ranking, and cut it to k only after the pages nobody judged are out.")
        sys.exit(1)

    print(f"nDCG at {K} of the new ranker: a page nobody judged counted as grade 0, and left out")
    as_zero, left_out = [], []
    for text, judged, old, new in QUERIES:
        missing = 0
        for page in new:
            if page not in judged:
                missing += 1
        as_zero.append(ndcg(new, judged, K))
        left_out.append(ndcg_judged_only(new, judged, K))
        print(f"  {text:<28}{as_zero[-1]:>6.2f}{left_out[-1]:>6.2f}   {missing} not judged")
    print(f"  {'mean':<28}{mean(as_zero):>6.2f}{mean(left_out):>6.2f}")
    old_scores = []
    for text, judged, old, new in QUERIES:
        old_scores.append(ndcg_judged_only(old, judged, K))
    print(f"the old ranker has {mean(old_scores):.2f} either way: every one of its pages was judged")
    print("\nOK")
