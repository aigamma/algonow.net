"""Worked example: score a ranking with nDCG.

Orbit compared two rankers for help search. Judges had graded the results:
2 for a page that answers the question, 1 for a page that relates to it, 0
for the rest. The team used MRR and counted every page with a grade as
relevant. The new ranker won: it puts something with a grade first for
every query. But users had to scroll, because what it puts first only
relates to the question, and the page that answers it comes third or fourth.
This file scores a ranking by how good each result is, and where it stands.

Input: four queries, each with the judges' grades and the top five results
of the old and the new ranker, inline.
Output: MRR and nDCG at 5 for both rankers, query by query and on average.
Run alone: python solution.py
"""
import math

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


def reciprocal_rank(ranking, judged):
    """What shipped: 1 over the rank of the first result with any grade."""
    for rank, page in enumerate(ranking, start=1):
        if judged.get(page, 0) >= 1:
            return 1 / rank
    return 0.0


def mean(values):
    return sum(values) / len(values)


if __name__ == "__main__":
    rr_old, rr_new, ndcg_old, ndcg_new = [], [], [], []
    print(f"{'query':<28}{'MRR old':>8}{'new':>6}{'nDCG old':>10}{'new':>6}")
    for text, judged, old, new in QUERIES:
        rr_old.append(reciprocal_rank(old, judged))
        rr_new.append(reciprocal_rank(new, judged))
        ndcg_old.append(ndcg(old, judged, K))
        ndcg_new.append(ndcg(new, judged, K))
        print(f"{text:<28}{rr_old[-1]:>8.2f}{rr_new[-1]:>6.2f}{ndcg_old[-1]:>10.2f}{ndcg_new[-1]:>6.2f}")
    print(f"{'mean':<28}{mean(rr_old):>8.2f}{mean(rr_new):>6.2f}{mean(ndcg_old):>10.2f}{mean(ndcg_new):>6.2f}")

    print(f"\nMRR says the new ranker is better, by {mean(rr_new) - mean(rr_old):.2f}")
    print(f"nDCG at {K} says it is worse, by {mean(ndcg_old) - mean(ndcg_new):.2f}")
    text, judged, old, new = QUERIES[0]
    print(f"for the first query the new ranker puts a page of grade {judged[new[0]]} first, and the page of grade {judged[new[3]]} fourth")

    assert math.isclose(dcg([2, 1, 0, 0, 0]), 3 + 1 / math.log2(3))
    assert math.isclose(ndcg(["a", "b", "c", "d", "e"], QUERIES[0][1], K), 1.0), "the best possible ranking scores 1"
    assert mean(rr_new) > mean(rr_old) and mean(ndcg_new) < mean(ndcg_old)
    print("\nOK")
