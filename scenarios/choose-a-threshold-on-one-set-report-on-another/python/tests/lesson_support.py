"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the decisions of a threshold counted another way (by the four
kinds of decision), tickets drawn from a known model of scores, and the
accuracy that a threshold really has under that model."""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "threshold_choice"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
# The model: four tickets in ten are urgent; the score of an urgent ticket is around 0.64 and of another around 0.40.
MODEL = {"urgent_share": 0.4, "urgent_mean": 0.64, "other_mean": 0.40, "spread": 0.17}
RUNS = {"seed": 6701, "draws": 5000, "tickets": 24, "lesson_seed": 2470}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def kinds(tickets, threshold):
    """The decisions of a threshold counted another way: the urgent tickets
    and the others are put in two lists first, and each list is cut at the
    threshold. Returns (hits, misses, alarms, passes)."""
    urgent = sorted(score for score, is_urgent in tickets if is_urgent)
    others = sorted(score for score, is_urgent in tickets if not is_urgent)
    misses = len([score for score in urgent if score < threshold])
    alarms = len([score for score in others if not score < threshold])
    return len(urgent) - misses, misses, alarms, len(others) - alarms


def draw(rng, count):
    """`count` tickets from the model: a score with two decimals between
    0.02 and 0.98, and whether the ticket is urgent."""
    out = []
    for _ in range(count):
        urgent = rng.random() < MODEL["urgent_share"]
        score = rng.gauss(MODEL["urgent_mean"] if urgent else MODEL["other_mean"], MODEL["spread"])
        out.append((min(0.98, max(0.02, round(score, 2))), urgent))
    return out


def below(value, mean):
    """The share of scores around `mean` that are below `value`, before rounding."""
    return 0.5 * (1 + math.erf((value - mean) / MODEL["spread"] / math.sqrt(2)))


def truth(threshold):
    """The accuracy that a threshold really has: its share of right
    decisions over all the tickets that the model can give, worked out
    from the model and not from a sample."""
    share = MODEL["urgent_share"]
    edge = threshold - 0.005        # a score is rounded to two decimals, so it reaches the threshold from half a hundredth below it
    return share * (1 - below(edge, MODEL["urgent_mean"])) + (1 - share) * below(edge, MODEL["other_mean"])
