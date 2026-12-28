"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/correct-a-judged-pass-rate-with-a-checked-sample/python/src/checked_sample')

top = '''import sys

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


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The judge now has a third verdict: unsure. The answers of a model are
counted by verdict in a dictionary, and people have checked some
answers of every pile. As shipped, corrected knows two piles, passed
and everything else, and takes the answers that the judge was unsure of
for failed ones. But people call many of them good. Change corrected
so that every verdict that has answers is a pile of its own:
it counts for its share of all answers, times the share of its checked
answers that people call good.

Expected:   corrected A is at 81.0% and B at 72.6%
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: every verdict that has answers is a
pile of its own.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def corrected(counts, checked):
    """Your change goes here. As shipped: two piles, passed and failed,
    and an answer with another verdict is taken for a failed one."""
    seen, good = piles(checked)
    total = sum(counts.values())
    if total == 0:
        raise ValueError("no answer was judged")
    rate = 0.0
    for verdict, count in (("p", counts["p"]), ("f", total - counts["p"])):
        if count == 0:
            continue
        if seen.get(verdict, 0) == 0:
            raise ValueError(f"no checked answer has the verdict {verdict}")
        rate += count / total * good[verdict] / seen[verdict]
    return rate


'''
answer = '''# --- answer begins ---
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


'''
main = '''if __name__ == "__main__":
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
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Checked sample lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
evaluation with a judge that errs. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
