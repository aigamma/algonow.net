"""Correct a judged pass rate with a checked sample.

Orbit compared two answer models with a judge model that says pass or
fail. The judge passed 848 of 1,000 answers of model B and 815 of model
A, so B shipped. But the judge passes a bad answer more easily when the
answer is long, and B writes long answers. A judged rate is the rate of
the judge, and not of the answers.

The rule: people check some answers that the judge passed and some that
it failed. Each pile counts for its share of all answers, times the
share of its checked answers that people call good.

Run alone: python solution.py
"""
JUDGED = {"A": (815, 1000), "B": (848, 1000)}
# The checked answers of a model, counted by two letters: what the judge
# said, p for passed or f for failed, and what people said, g for good
# or b for bad.
CHECKED = {
    "A": {"pg": 24, "pb": 1, "fg": 6, "fb": 19},
    "B": {"pg": 21, "pb": 4, "fg": 4, "fb": 21},
}


def piles(checked):
    """For each verdict of the judge, how many checked answers it has
    and how many of them people call good."""
    seen = {"p": 0, "f": 0}
    good = {"p": 0, "f": 0}
    for (judge, people), count in checked.items():
        if judge not in seen or people not in "gb":
            raise ValueError(f"checked answers are pg, pb, fg or fb, and not {judge + people}")
        if count < 0:
            raise ValueError(f"{count} checked answers of the kind {judge + people} is no count")
        seen[judge] += count
        good[judge] += count * (people == "g")
    return seen, good


def corrected(passed, total, checked):
    """The pass rate of all answers as people would give it: each pile
    of the judge counts for its share of the answers, times the share
    of its checked answers that people call good."""
    if not 0 <= passed <= total or total == 0:
        raise ValueError(f"{passed} of {total} answers passed is no count")
    seen, good = piles(checked)
    rate = 0.0
    for verdict, count in (("p", passed), ("f", total - passed)):
        if count == 0:
            continue
        if seen[verdict] == 0:
            raise ValueError(f"no checked answer has the verdict {verdict}")
        rate += count / total * good[verdict] / seen[verdict]
    return rate


if __name__ == "__main__":
    rates = {}
    print(f"{'model':<7}{'judged':>6}{'good of the passed':>20}{'good of the failed':>20}"
          f"{'corrected':>11}")
    for model, (passed, total) in JUDGED.items():
        seen, good = piles(CHECKED[model])
        rates[model] = (passed / total, corrected(passed, total, CHECKED[model]))
        of_passed = f"{good['p']} of {seen['p']}"
        of_failed = f"{good['f']} of {seen['f']}"
        print(f"{model:<7}{rates[model][0]:>6.1%}{of_passed:>20}{of_failed:>20}"
              f"{rates[model][1]:>11.1%}")
    print()
    judged_lead = (rates["B"][0] - rates["A"][0]) * 100
    true_lead = (rates["A"][1] - rates["B"][1]) * 100
    print(f"as judged B is ahead by {judged_lead:.1f} points")
    print(f"corrected A is ahead by {true_lead:.1f} points")

    assert judged_lead > 0 and true_lead > 0, "the judged order is the wrong one"
    five = {"pg": 1, "pb": 1, "fg": 1, "fb": 2}
    assert piles(five) == ({"p": 2, "f": 3}, {"p": 1, "f": 1}), "five checked answers"
    assert corrected(50, 100, {"pg": 2, "fb": 2}) == 0.5, "a judge that is always right"
    assert corrected(80, 100, {"pg": 1, "pb": 1, "fg": 1, "fb": 1}) == 0.5, "one that knows nothing"
    assert corrected(100, 100, {"pg": 2, "pb": 1}) == 2 / 3, "no answer failed: no check needed"
    same = corrected(815, 1000, CHECKED["B"])
    assert same < rates["A"][1], "with one judged rate, the model whose passes are more often good"
    print("OK")
