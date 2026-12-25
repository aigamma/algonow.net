"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent table that names the outcome of a ticket from three
yes-or-no facts (where the lesson walks through early returns), and seeded
simulations of a teacher with a weak spot and of two kinds of student."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "error_breakdown"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
LABELS = ["billing", "bug", "access"]
# (the teacher is right, the student is right, the two give the same answer) -> the outcome
TABLE = {
    (True, True, True): "right",
    (False, True, False): "fixed",
    (True, False, False): "own",
    (False, False, True): "inherited",
    (False, False, False): "both wrong",
}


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


def named(label, teacher, student):
    """The outcome of one ticket, looked up from three facts."""
    return TABLE[(teacher == label, student == label, teacher == student)]


def teacher_answer(rng, label):
    """A teacher that is right nine times in ten, except on access tickets,
    which it takes for bugs six times in ten."""
    if label == "access":
        return "bug" if rng.random() < 0.6 else "access"
    return label if rng.random() < 0.9 else rng.choice([other for other in LABELS if other != label])


def copying_rows(rng, count):
    """Tickets answered by that teacher and by a student that gives the
    teacher's answer nine times in ten, and a random label otherwise."""
    rows = []
    for _ in range(count):
        label = rng.choice(LABELS)
        teacher = teacher_answer(rng, label)
        student = teacher if rng.random() < 0.9 else rng.choice(LABELS)
        rows.append((label, teacher, student))
    return rows


def independent_rows(rng, count):
    """Tickets answered by that teacher and by a student that never saw it:
    right seven times in ten on every label, and wrong at random otherwise."""
    rows = []
    for _ in range(count):
        label = rng.choice(LABELS)
        teacher = teacher_answer(rng, label)
        student = label if rng.random() < 0.7 else rng.choice([other for other in LABELS if other != label])
        rows.append((label, teacher, student))
    return rows


def random_rows(rng):
    """Rows with any three answers, for the checks that must always hold."""
    return [(rng.choice(LABELS), rng.choice(LABELS), rng.choice(LABELS)) for _ in range(rng.randint(1, 60))]
