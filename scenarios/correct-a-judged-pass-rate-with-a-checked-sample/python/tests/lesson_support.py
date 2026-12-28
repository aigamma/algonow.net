"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded judge with people who check a sample. The lesson files do not
import this module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "checked_sample"
FIXTURES = HERE.parent / "fixtures"

# The seeded evaluation. Two models answer 1,000 questions each. An answer is good or bad, as people would call it:
# for model A 82 answers in 100 are good, and for model B 74. A judge model says pass or fail. It passes 95 in 100
# good answers of A and 20 in 100 bad ones. For B, which writes long answers, it passes 97 in 100 good answers and
# 50 in 100 bad ones. So the judge passes more answers of B, and B is the worse model. People then check a sample
# of each model: the same number of answers from the pile that the judge passed and from the pile that it failed,
# or a sample drawn from all answers. A second judge is a better one, with two models that are close: 80 and 77 in
# 100 answers good, 98 in 100 good answers passed for both, and 8 and 25 in 100 bad ones.
#
# The evaluation is run many times with other answers, and each way of reporting a pass rate is held against what
# people would say for all 1,000 answers of that run. The models and the judge are made up; the numbers show what
# a judge that errs more for one model does to a comparison, and what a checked sample can repair.
RUN = {"seed": 16301, "answers": 1000, "runs": 1000}
LENIENT = {"A": (0.82, 0.95, 0.20), "B": (0.74, 0.97, 0.50)}
CLOSE = {"A": (0.80, 0.98, 0.08), "B": (0.77, 0.98, 0.25)}
# For the practice variation the judge has a third verdict, unsure. Of 100 good answers of model A it passes 88, is
# unsure of 7 and fails 5; of 100 bad ones it passes 15, is unsure of 25 and fails 60. For model B the numbers are
# 92, 5 and 3 for good answers, and 42, 28 and 30 for bad ones. People check 20 answers of each pile.
UNSURE = {"A": (0.82, (0.88, 0.07), (0.15, 0.25)), "B": (0.74, (0.92, 0.05), (0.42, 0.28))}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def answers(rng, model):
    """The answers of one model in one run: for each, whether people call it good, and whether the judge passes it."""
    truth, pass_good, pass_bad = model
    people = [rng.random() < truth for _ in range(RUN["answers"])]
    judge = [rng.random() < (pass_good if good else pass_bad) for good in people]
    return people, judge


def written(people, judge, places):
    """The checked answers at some places, as the lesson counts them: by two letters, what the judge said and what
    people said."""
    counts = {}
    for place in places:
        pair = ("p" if judge[place] else "f") + ("g" if people[place] else "b")
        counts[pair] = counts.get(pair, 0) + 1
    return counts


def of(checked, place, letter):
    """How many checked answers have a letter at a place of their two letters."""
    return sum(count for pair, count in checked.items() if pair[place] == letter)


def from_piles(rng, judge, each):
    """Places of checked answers: the same number from the pile that the judge passed and from the pile that it failed."""
    passed = [place for place, verdict in enumerate(judge) if verdict]
    failed = [place for place, verdict in enumerate(judge) if not verdict]
    return rng.sample(passed, min(each, len(passed))) + rng.sample(failed, min(each, len(failed)))


def plain(checked):
    """The share of the checked answers that people call good, with no weight for a pile."""
    return of(checked, 1, "g") / sum(checked.values())


def gap(passed, total, checked):
    """The judged rate, less the gap between the judge and the people on the checked answers."""
    by_judge = of(checked, 0, "p") / sum(checked.values())
    return min(1.0, max(0.0, passed / total - (by_judge - plain(checked))))


def ratio(passed, total, checked):
    """The judged rate, corrected with the two rates of error of the judge, where they can be measured."""
    good, bad = of(checked, 1, "g"), of(checked, 1, "b")
    if not good or not bad:
        return None
    pass_good = checked.get("pg", 0) / good
    pass_bad = checked.get("pb", 0) / bad
    if pass_good <= pass_bad:
        return None
    return min(1.0, max(0.0, (passed / total - pass_bad) / (pass_good - pass_bad)))


@functools.lru_cache(maxsize=None)
def measured(models="lenient", seed=RUN["seed"], runs=RUN["runs"]):
    """Many runs of the evaluation. For each way of reporting a pass rate: its mean error, the root of its mean
    squared error, and how often it puts the two models in the order of the truth."""
    from checked_sample import solution
    world = LENIENT if models == "lenient" else CLOSE
    rng = random.Random(seed)
    errors, right, undefined, unchecked = {}, {}, 0, 0
    for _ in range(runs):
        got, true = {}, {}
        for name, model in world.items():
            people, judge = answers(rng, model)
            passed, total = sum(judge), len(judge)
            true[name] = sum(people) / total
            ways = {"judged": passed / total}
            for each in (25, 50, 100):
                checked = written(people, judge, from_piles(rng, judge, each))
                ways[("rule", each)] = solution.corrected(passed, total, checked)
                if each == 25:
                    ways["plain of piles"] = plain(checked)
                    ways["gap of piles"] = gap(passed, total, checked)
            for size in (50, 100):
                checked = written(people, judge, rng.sample(range(total), size))
                ways[("plain", size)] = plain(checked)
                ways[("gap", size)] = gap(passed, total, checked)
                found = ratio(passed, total, checked)
                undefined += found is None
                ways[("ratio", size)] = ways[("plain", size)] if found is None else found
                try:
                    ways[("rule at random", size)] = solution.corrected(passed, total, checked)
                except ValueError:
                    unchecked += 1
                    ways[("rule at random", size)] = ways[("plain", size)]
            got[name] = ways
            for way, value in ways.items():
                errors.setdefault(way, []).append(value - true[name])
        for way in got["A"]:
            right[way] = right.get(way, 0) + ((got["A"][way] > got["B"][way]) == (true["A"] > true["B"]))
    out = {way: {"bias": round(sum(found) / len(found), 4), "rmse": round(math.sqrt(sum(error * error for error in found) / len(found)), 4), "right": right[way]} for way, found in errors.items()}
    out["undefined"] = undefined
    out["unchecked"] = unchecked
    return out


def verdicts(rng, model):
    """The answers of one model of the practice variation: whether people call each good, and the letter of the judge."""
    truth, of_good, of_bad = model
    people = [rng.random() < truth for _ in range(RUN["answers"])]
    judge = []
    for good in people:
        passes, unsure = of_good if good else of_bad
        draw = rng.random()
        judge.append("p" if draw < passes else ("u" if draw < passes + unsure else "f"))
    return people, judge


@functools.lru_cache(maxsize=None)
def practice_measured(seed=RUN["seed"], runs=RUN["runs"], each=20):
    """Many runs of the evaluation with a judge of three verdicts, for both versions of the practice variation and
    for the judged rate: the mean error, the root of the mean squared error, and how often the order is right."""
    from checked_sample import practice_answer, starter
    rng = random.Random(seed)
    errors, right, piles_seen = {}, {}, {"p": 0, "f": 0, "u": 0}
    for _ in range(runs):
        got, true = {}, {}
        for name, model in UNSURE.items():
            people, judge = verdicts(rng, model)
            counts = {letter: judge.count(letter) for letter in "pfu"}
            for letter, count in counts.items():
                piles_seen[letter] += count
            places = []
            for letter in "pfu":
                pile = [place for place, verdict in enumerate(judge) if verdict == letter]
                places += rng.sample(pile, min(each, len(pile)))
            checked = {}
            for place in places:
                pair = judge[place] + ("g" if people[place] else "b")
                checked[pair] = checked.get(pair, 0) + 1
            true[name] = sum(people) / len(people)
            got[name] = {"judged": counts["p"] / len(judge), "shipped": starter.corrected(counts, checked), "answer": practice_answer.corrected(counts, checked)}
            for way, value in got[name].items():
                errors.setdefault(way, []).append(value - true[name])
        for way in got["A"]:
            right[way] = right.get(way, 0) + ((got["A"][way] > got["B"][way]) == (true["A"] > true["B"]))
    out = {way: {"bias": round(sum(found) / len(found), 4), "rmse": round(math.sqrt(sum(error * error for error in found) / len(found)), 4), "right": right[way]} for way, found in errors.items()}
    out["piles"] = {letter: round(count / (2 * runs)) for letter, count in piles_seen.items()}
    return out
