"""Answer to the practice variation: every verdict that has answers is a
pile of its own.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

JUDGED = {"A": {"p": 760, "f": 150, "u": 90}, "B": {"p": 790, "f": 110, "u": 100}}
# The checked answers of a model, counted by two letters: what the judge
# said, p for passed, f for failed or u for unsure, and what people
# said, g for good or b for bad.
CHECKED = {
    "A": {"pg": 19, "pb": 1, "fg": 4, "fb": 11, "ug": 8, "ub": 7},
    "B": {"pg": 17, "pb": 3, "fg": 2, "fb": 13, "ug": 6, "ub": 9},
}


def piles(checked):
    """For each verdict of the judge, how many checked answers it has
    and how many of them people call good."""
    seen = {}
    good = {}
    for (judge, people), count in checked.items():
        if people not in "gb":
            raise ValueError(f"people say g or b of an answer, and not {people}")
        if count < 0:
            raise ValueError(f"{count} checked answers of the kind {judge + people} is no count")
        seen[judge] = seen.get(judge, 0) + count
        good[judge] = good.get(judge, 0) + count * (people == "g")
    return seen, good


# --- answer begins ---
def corrected(counts, checked):
    """The pass rate of all answers as people would give it: each pile
    of the judge, whatever its verdict, counts for its share of the
    answers, times the share of its checked answers that people call
    good."""
    seen, good = piles(checked)
    total = sum(counts.values())
    if total == 0:
        raise ValueError("no answer was judged")
    rate = 0.0
    for verdict, count in counts.items():
        if count == 0:
            continue
        if seen.get(verdict, 0) == 0:
            raise ValueError(f"no checked answer has the verdict {verdict}")
        rate += count / total * good[verdict] / seen[verdict]
    return rate
# --- answer ends ---


if __name__ == "__main__":
    sure = corrected({"p": 60, "f": 20, "u": 20}, {"pg": 2, "fb": 2, "ug": 2})
    if abs(sure - 0.8) > 1e-9:
        print(f"NOT OK: 60 answers passed, 20 failed and 20 unsure, and people call the checked "
              f"ones good, bad and good: corrected gives {sure:.2f}; the unsure pile counts for "
              "its own share of good answers, which makes 0.80")
        sys.exit(1)
    try:
        other = corrected({"x": 30, "y": 10}, {"xg": 1, "xb": 1, "yg": 2})
    except (KeyError, ValueError):
        print("NOT OK: with the verdicts x and y corrected raised an error; a pile is whatever "
              "verdict the counts have, and no verdict is known by name")
        sys.exit(1)
    if abs(other - 0.625) > 1e-9:
        print(f"NOT OK: 30 answers with the verdict x, half of them good, and 10 with y, all "
              f"good: corrected gives {other:.3f}, and 0.625 is right")
        sys.exit(1)
    try:
        corrected({"p": 50, "u": 50}, {"pg": 1, "pb": 1})
    except ValueError:
        pass
    else:
        print("NOT OK: 50 answers are unsure and no unsure answer was checked: corrected gave a "
              "rate; a pile that has answers and no checked one is an error")
        sys.exit(1)
    try:
        corrected({"p": 50, "f": 0}, {"pg": 1, "pb": 1})
    except ValueError:
        print("NOT OK: no answer failed and corrected raised an error; a pile without answers "
              "needs no checked answer")
        sys.exit(1)
    rates = {}
    print(f"{'model':<7}{'passed':>7}{'failed':>7}{'unsure':>7}{'corrected':>11}")
    for model, counts in JUDGED.items():
        rates[model] = corrected(counts, CHECKED[model])
        print(f"{model:<7}{counts['p']:>7}{counts['f']:>7}{counts['u']:>7}{rates[model]:>11.1%}")
    print(f"corrected A is at {rates['A']:.1%} and B at {rates['B']:.1%}")
    print("OK")
