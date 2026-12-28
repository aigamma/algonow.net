"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded tickets with four made-up models. The lesson files do not
import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "brier_score"
FIXTURES = HERE.parent / "fixtures"

# The seeded evaluations. Each of 300 evaluations has 400 tickets. A ticket has a chance of being urgent, drawn from a
# beta distribution with a mean of 0.30 and kept between 0.02 and 0.98, and it is urgent with that chance. Four
# made-up models give it a probability. The careful one knows the chance up to a small error (a normal one with a
# standard deviation of 0.08) and says it in steps of 0.05, from 0.05 to 0.95. The bold one makes the same calls and
# is sure of them: 0.99 where the careful one says 0.50 or more, and 0.01 elsewhere. The shy one keeps the order of
# the careful one and squeezes it toward one half: 0.50 plus 0.4 times what the careful one says less 0.50. The flat
# one says 0.30 for every ticket. So three of the four make the same calls at 0.50, by construction, and the
# careful one is the only one whose numbers are right as numbers and tell tickets apart. The numbers show what each
# of three scores rewards, and not how real models behave.
RUN = {"seed": 15701, "evaluations": 300, "tickets": 400}
NAMES = ("flat", "bold", "careful", "shy")
STEP = 0.05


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


def evaluation(rng, count=RUN["tickets"]):
    """One evaluation: what happened to every ticket, and what each of the four models says about it."""
    urgent, careful, bold, shy = [], [], [], []
    for _ in range(count):
        chance = min(0.98, max(0.02, rng.betavariate(0.6, 1.4)))
        urgent.append(1 if rng.random() < chance else 0)
        belief = min(0.95, max(0.05, chance + rng.gauss(0, 0.08)))
        said = round(round(belief / STEP) * STEP, 2)
        careful.append(said)
        bold.append(0.99 if said >= 0.5 else 0.01)
        shy.append(round(0.5 + 0.4 * (said - 0.5), 2))
    return urgent, {"flat": [0.3] * count, "bold": bold, "careful": careful, "shy": shy}


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"]):
    """Every evaluation of one seed."""
    rng = random.Random(seed)
    return tuple(evaluation(rng) for _ in range(RUN["evaluations"]))


def paged(said, urgent):
    """How many of the fifth of the tickets with the highest probabilities were urgent. Tickets with the same
    probability are taken in the order in which they came."""
    order = sorted(range(len(said)), key=lambda place: -said[place])
    return sum(urgent[place] for place in order[: len(said) // 5])


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], module_name="solution"):
    """Every evaluation with the functions of a lesson file: the three scores of each model, which models each
    score names as the best, and what the probabilities are worth to the pager and to the staffing plan."""
    module = __import__(f"brier_score.{module_name}", fromlist=["brier"])
    out = {"best": {"accuracy": {}, "calibration": {}, "brier": {}}, "sum": {name: {"accuracy": 0.0, "calibration": 0.0, "brier": 0.0, "paged": 0, "staffing": 0.0} for name in NAMES},
           "tickets": 0, "urgent": 0, "bold under flat": 0}
    for urgent, models in world(seed):
        out["tickets"] += len(urgent)
        out["urgent"] += sum(urgent)
        scores = {"accuracy": module.scored(models, urgent, module.accuracy), "calibration": module.scored(models, urgent, module.calibration_error), "brier": module.scored(models, urgent, module.brier)}
        for way, pick in (("accuracy", max), ("calibration", min), ("brier", min)):
            for name in module.best(scores[way], pick):
                out["best"][way][name] = out["best"][way].get(name, 0) + 1
            for name in NAMES:
                out["sum"][name][way] += scores[way][name]
        out["bold under flat"] += scores["brier"]["bold"] < scores["brier"]["flat"]
        for name in NAMES:
            out["sum"][name]["paged"] += paged(models[name], urgent)
            out["sum"][name]["staffing"] += abs(sum(models[name]) - sum(urgent))
    return out
