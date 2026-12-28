"""Score a question over every wording of it.

Orbit grades its assistant on test questions before a release. Every
question had been written once, by the team. Model B answered more of
them than model A, and shipped. Then users asked the same things in
their own words, and B failed where the test said it knew the answer:
it had been tuned on examples in the phrasing of the team. A question
that is answered in one wording has not been shown to be known.

The rule: a test question is asked in several wordings that have the
same right answer, the first of them the team's own. The score of a
model is its share of right answers over all the wordings, and a
question counts as held only when every wording of it is answered.

Run alone: python solution.py
"""

RESULTS = {    # a model, and for each of eight questions its marks in three wordings: 1 is right
    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 0), (1, 1, 1), (0, 0, 0), (1, 1, 1), (0, 1, 1), (1, 0, 1)],
    "B": [(1, 0, 0), (1, 1, 0), (1, 0, 1), (1, 1, 1), (1, 0, 0), (1, 0, 1), (1, 1, 0), (0, 1, 1)],
}


def first_wording(marks):
    """As shipped: the share of questions whose first wording is
    answered."""
    right = 0
    for row in marks:
        right += row[0]
    return right / len(marks)


def every_wording(marks):
    """The rule: the share of right answers over all the wordings, and
    the share of questions that are answered in every wording. Each
    question has as many wordings as the first."""
    right, held = 0, 0
    for number, row in enumerate(marks, start=1):
        if len(row) != len(marks[0]):
            raise ValueError(f"question {number} has a row of {len(row)}, and the first a row of "
                             f"{len(marks[0])}")
        right += sum(row)
        if all(row):
            held += 1
    return right / (len(marks) * len(marks[0])), held / len(marks)


def by_wording(marks):
    """The share of right answers for the first wordings, for the
    second ones, and so on: the columns of the table."""
    shares = []
    for column in zip(*marks, strict=True):
        shares.append(sum(column) / len(column))
    return shares


def ahead(scores):
    """The name with the highest score, the first of them."""
    return max(scores, key=scores.get)


if __name__ == "__main__":
    kept = repr(RESULTS)
    shipped, ruled, held = {}, {}, {}
    print(f"{'model':<7}{'first wording':>13}{'all wordings':>14}{'every wording':>15}"
          "   by wording")
    for name, marks in RESULTS.items():
        shipped[name] = first_wording(marks)
        ruled[name], held[name] = every_wording(marks)
        columns = ""
        for value in by_wording(marks):
            columns += f"{value:>7.1%}"
        print(f"{name:<7}{shipped[name]:>13.1%}{ruled[name]:>14.1%}{held[name]:>15.1%}  {columns}")
    print()
    old, new = ahead(shipped), ahead(ruled)
    print(f"as shipped: {old} is ahead, with {shipped[old]:.1%} on the first wording")
    print(f"with the rule: {new} is ahead, with {ruled[new]:.1%} over all wordings, "
          f"and holds {held[new]:.1%} of the questions in every wording")

    assert (old, new) == ("B", "A"), "the first wording and all the wordings name another model"
    assert shipped == {"A": 0.75, "B": 0.875}, "six and seven of the eight first wordings"
    assert ruled == {"A": 0.75, "B": 0.625}, "18 and 15 of the 24 answers"
    assert held == {"A": 0.5, "B": 0.125}, "four questions and one question"
    assert by_wording(RESULTS["B"]) == [0.875, 0.5, 0.5], "B is right on the team's wording"
    assert repr(RESULTS) == kept, "the input is as it was"
    print("OK")
