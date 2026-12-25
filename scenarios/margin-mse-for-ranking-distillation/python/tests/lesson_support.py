"""Shared by the lesson's two test modules: run one file alone in an empty
directory, both losses over exact fractions (written with comprehensions,
where the lesson uses loops), and seeded random batches of score pairs."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "margin_loss"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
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


def exact(pairs):
    return [(Fraction(str(pos)), Fraction(str(neg))) for pos, neg in pairs]


def exact_score_mse(teacher, student):
    differences = [s - t for t_pair, s_pair in zip(exact(teacher), exact(student)) for t, s in zip(t_pair, s_pair)]
    return sum(d * d for d in differences) / len(differences)


def exact_margin_errors(teacher, student):
    return [((s_pos - s_neg) - (t_pos - t_neg)) ** 2 for (t_pos, t_neg), (s_pos, s_neg) in zip(exact(teacher), exact(student))]


def exact_margin_mse(teacher, student):
    errors = exact_margin_errors(teacher, student)
    return sum(errors) / len(errors)


def random_batch(rng):
    """One to eight pairs of scores in tenths from 0.0 to 1.0, for a teacher and a student."""
    size = rng.randint(1, 8)
    pair = lambda: (rng.randint(0, 10) / 10, rng.randint(0, 10) / 10)
    return [pair() for _ in range(size)], [pair() for _ in range(size)]
