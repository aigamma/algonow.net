"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the break-even found another way (the bills of each way are added
up month after month until the bill with the student is the lower one), and a
grid of features for the measurement."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "break_even"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
VOLUMES = [10_000, 20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000]
SHARES = [step / 20 for step in range(21)]
HORIZON = 1200          # months: a hundred years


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


def exact(number):
    """A price or a share as an exact fraction of its decimal digits."""
    return Fraction(str(number))


def bills(lesson, volume, escalated, hosting=0):
    """What one month costs each way, and what the project costs once, in
    exact fractions of a dollar: from the tokens of one request and the
    prices for a million tokens. Returns (teacher, student, once)."""
    def request(price):
        return (lesson.TOKENS_IN * exact(price["in"]) + lesson.TOKENS_OUT * exact(price["out"])) / 1_000_000

    teacher = volume * request(lesson.TEACHER)
    student = volume * (request(lesson.STUDENT) + exact(escalated) * request(lesson.TEACHER)) + exact(hosting)
    once = lesson.EXAMPLES * request(lesson.TEACHER) + sum(exact(cost) for cost in lesson.PROJECT.values())
    return teacher, student, once


def first_month_repaid(lesson, volume, escalated, hosting=0):
    """The first whole month at the end of which all the bills with the
    student, the project among them, are no higher than all the bills
    with the teacher alone. None when that month does not come in a
    hundred years. The bills are added up month after month."""
    teacher, student, once = bills(lesson, volume, escalated, hosting)
    paid_teacher = Fraction(0)
    paid_student = once
    for month in range(1, HORIZON + 1):
        paid_teacher += teacher
        paid_student += student
        if paid_student <= paid_teacher:
            return month
    return None
