"""The trace that the animation must replay, derived from the lesson files:
for each model the answers that the judge passed and all its answers, the
checked answers of each pile with how many people call good, the judged
rate and the corrected one, and the share of all checked answers that are
good; then both versions of the practice variation. And, for the port of
the functions that the animation runs on, what Python gives for other
counts and other checked answers."""
import random

from lesson_support import LENIENT, answers, from_piles, plain, written
from checked_sample import practice_answer, solution, starter

# Counts and checked answers made by hand, each for one purpose: a judge that is always right, one that knows
# nothing, a pile without answers, a pile without a checked answer, counts that are no counts, letters that are no
# verdict, a kind of one letter and of three, a count below 0 and of 0, and no checked answer at all.
BY_HAND = [[50, 100, {"pg": 2, "fb": 2}], [80, 100, {"pg": 1, "pb": 1, "fg": 1, "fb": 1}], [100, 100, {"pg": 2, "pb": 1}], [0, 100, {"fg": 1, "fb": 3}], [0, 100, {"pg": 1}], [100, 100, {"fb": 1}], [50, 100, {"pg": 2}], [50, 100, {"fb": 1}], [50, 100, {}],
           [0, 0, {"pg": 1, "fb": 1}], [5, 4, {"pg": 1, "fb": 1}], [-1, 4, {"pg": 1, "fb": 1}], [1, 3, {"pg": 1, "fb": 1}], [2, 3, {"pg": 1, "pb": 2, "fg": 1}], [1, 2, {"pg": 1, "xb": 1}], [1, 2, {"pg": 1, "fq": 1}], [1, 2, {"pg": 1, "f": 1}], [1, 2, {"pg": 1, "fbb": 1}],
           [1, 2, {"Pg": 1, "fb": 1}], [1, 2, {"pg": 1, "fB": 1}], [7, 9, {"pg": 3, "pb": 1, "fg": 1, "fb": 2}], [1, 1000000, {"pb": 1, "fg": 1}], [3, 7, {"gp": 1, "bf": 1}], [1, 2, {"pg": -1, "fb": 2}], [1, 2, {"pg": 0, "fb": 2}],
           [1, 2, {"pg": 1, "pb": 0, "fg": 0, "fb": 5}], [5, 4, {"pg": 1, "xb": 1}], [1, 2, {"pg": 1, "fb": 1, "": 1}], [1, 2, {"px": 1, "fb": 1}]]
VERDICTS = [[{"p": 60, "f": 20, "u": 20}, {"pg": 2, "fb": 2, "ug": 2}], [{"x": 30, "y": 10}, {"xg": 1, "xb": 1, "yg": 2}], [{"p": 50, "u": 50}, {"pg": 1, "pb": 1}], [{"p": 50, "f": 0}, {"pg": 1, "pb": 1}],
            [{"p": 760, "f": 150, "u": 90}, {"pg": 1, "pb": 1, "fb": 1, "ug": 1, "ub": 2}], [{}, {"pg": 1}], [{"p": 0}, {"pg": 1}], [{"f": 10}, {"pg": 1, "fb": 1}], [{"u": 5, "p": 5}, {"ug": 1, "ub": 1, "pg": 1}], [{"p": 1, "f": 1}, {"pg": 1, "fq": 1}],
            [{"p": 3, "f": 1}, {}], [{"constructor": 2, "toString": 2}, {"cg": 1, "tb": 1}], [{"c": 2, "t": 2}, {"cg": 1, "tb": 1}], [{"p": 10, "f": 10, "u": 10}, {"pg": 1, "fb": 1, "ug": 1, "xg": 1, "xb": 1}], [{"p": 1, "f": 1}, {"pg": 1, "fb": -2}],
            [{"p": 5, "f": 5}, {"pg": 0, "fb": 3}]]


def nine(value):
    """A number kept to nine digits."""
    return float(f"{value:.9g}")


def tried(function, *given):
    """What a function gives, or the name of its error."""
    try:
        found = function(*given)
    except (ValueError, KeyError, ZeroDivisionError, TypeError) as error:
        return {"error": type(error).__name__}
    return nine(found) if isinstance(found, float) else found


def derive_trace():
    models = []
    for name, (passed, total) in solution.JUDGED.items():
        checked = solution.CHECKED[name]
        seen, good = solution.piles(checked)
        models.append({"model": name, "passed": passed, "total": total, "seen": seen, "good": good, "judged": nine(passed / total), "corrected": nine(solution.corrected(passed, total, checked)), "plain": nine(plain(checked))})
    practice = []
    for name, counts in starter.JUDGED.items():
        seen, good = starter.piles(starter.CHECKED[name])
        practice.append({"model": name, "counts": counts, "seen": seen, "good": good, "shipped": nine(starter.corrected(counts, starter.CHECKED[name])), "answer": nine(practice_answer.corrected(counts, practice_answer.CHECKED[name]))})
    return {"models": models, "practice": practice}


def derive_correcting():
    """What Python gives, for the port to be held against: the piles and the corrected rate for counts and checked
    answers made by hand, with the name of the error where there is one; both versions of the practice variation
    for counts by verdict made by hand; and 60 seeded samples of checked answers with their corrected rate."""
    rng = random.Random(1630)
    seeded = []
    for number in range(60):
        people, judge = answers(rng, LENIENT["AB"[number % 2]])
        places = from_piles(rng, judge, rng.randint(1, 30)) if number % 3 else rng.sample(range(len(judge)), rng.randint(5, 60))
        checked = written(people, judge, places)
        seeded.append([sum(judge), len(judge), checked, tried(solution.piles, checked), tried(solution.corrected, sum(judge), len(judge), checked)])
    return {"by_hand": [[passed, total, checked, tried(solution.piles, checked), tried(solution.corrected, passed, total, checked)] for passed, total, checked in BY_HAND], "seeded": seeded,
            "verdicts": [[counts, checked, tried(starter.piles, checked), tried(starter.corrected, counts, checked), tried(practice_answer.corrected, counts, checked)] for counts, checked in VERDICTS]}
