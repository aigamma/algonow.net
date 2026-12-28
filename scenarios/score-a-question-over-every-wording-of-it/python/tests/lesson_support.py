"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded test set of 400 questions that two models answer in five
wordings each. The lesson files do not import this module, and they run
without it."""
import functools
import pathlib
import random
import statistics
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "wordings"
FIXTURES = HERE.parent / "fixtures"

# The seeded test set. Each of 400 questions has a difficulty, and is written in 5 wordings: the first is the
# team's own, and the other four come from users. A model answers a wording when its skill, less the difficulty of
# the question, plus what that wording happens to do to it, is above zero. Model A has the higher skill, and a
# wording moves it little. Model B has the lower skill, a wording moves it twice as much, and the wording of the
# team adds a great deal to it: it was tuned on examples in that phrasing.
#
# The test set is made up: the numbers show what each way of scoring does on these two models, and not how much
# the wording of a question moves a model of a real product.
RUN = {"seed": 17501, "questions": 400, "wordings": 5, "models": (("A", 0.8, 0.0, 0.5), ("B", 0.2, 1.4, 1.0)), "draws": 400}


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


@functools.lru_cache(maxsize=None)
def graded(seed=RUN["seed"], questions=RUN["questions"], wordings=RUN["wordings"]):
    """For each model the marks of every question in every wording: 1 for a right answer and 0 for a wrong one."""
    rng = random.Random(seed)
    hard = [rng.gauss(0, 1) for question in range(questions)]
    marks = {}
    for name, skill, bonus, moved in RUN["models"]:
        rows = []
        for question in range(questions):
            rows.append(tuple(1 if skill + (bonus if wording == 0 else 0.0) - hard[question] + moved * rng.gauss(0, 1) > 0 else 0 for wording in range(wordings)))
        marks[name] = tuple(rows)
    return marks


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"]):
    """For each model: its share on the first wording, as shipped; its share over all the wordings and the share
    of questions that it answers in every wording, by the rule; its share on the four wordings of users alone; its
    share for each wording; and how many questions depend on the wording, by the practice answer."""
    from wordings import practice_answer, solution
    found = {}
    for name, marks in graded(seed).items():
        over, held = solution.every_wording(marks)
        users = [row[1:] for row in marks]
        found[name] = {"first": solution.first_wording(marks), "all": over, "held": held, "users": solution.every_wording(users)[0], "by": solution.by_wording(marks), "depend": len(practice_answer.depends(marks)),
                       "never": sum(not any(row) for row in marks)}
    return found


@functools.lru_cache(maxsize=None)
def one_each(seed=RUN["seed"]):
    """A rival: each question is asked in one wording of a user, picked at random, and this 400 times with other
    picks. In how many of the draws model A is ahead, the mean of its lead, the spread of the lead, and its least."""
    marks = graded(seed)
    master = random.Random(f"{seed} one wording each")
    leads = []
    for draw in range(RUN["draws"]):
        rng = random.Random(master.getrandbits(48))
        picks = [rng.randrange(1, RUN["wordings"]) for question in range(RUN["questions"])]
        shares = {name: sum(rows[question][pick] for question, pick in enumerate(picks)) / len(picks) for name, rows in marks.items()}
        leads.append(shares["A"] - shares["B"])
    return [sum(lead > 0 for lead in leads), round(statistics.fmean(leads), 4), round(statistics.pstdev(leads), 4), round(min(leads), 4)]


@functools.lru_cache(maxsize=None)
def team_only(seed=RUN["seed"], questions=2000):
    """A rival: five times as many questions, each in the wording of the team alone. The share of each model."""
    from wordings import solution
    return {name: solution.first_wording(marks) for name, marks in graded(seed + 100, questions, 1).items()}
