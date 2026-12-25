"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent count that sorts every question into one of four
kinds by its two verdicts (where the lesson translates positions into
prompts), and a simulated judge with a preference and a taste for the first
position."""
import os
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "judge_orders"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
KINDS = {("first", "second"): "A twice", ("second", "first"): "B twice", ("first", "first"): "first twice", ("second", "second"): "second twice"}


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


def kinds(verdicts):
    """How many questions the judge decided for A twice, for B twice, for the
    first answer twice, and for the second answer twice."""
    return Counter(KINDS[(a_first, b_first)] for _, a_first, b_first in verdicts)


def counted(verdicts):
    """Every number of the lesson, from the four kinds alone."""
    kind = kinds(verdicts)
    return {
        "a_first_pass": (kind["A twice"] + kind["first twice"], kind["B twice"] + kind["second twice"]),
        "b_first_pass": (kind["A twice"] + kind["second twice"], kind["B twice"] + kind["first twice"]),
        "both": (kind["A twice"], kind["B twice"], kind["first twice"] + kind["second twice"]),
        "first": kind["A twice"] + kind["B twice"] + 2 * kind["first twice"],
    }


def simulated(rng, count, gap, bias):
    """Verdicts of a judge that prefers A's answer with probability one half
    plus `gap`, moved up by `bias` when A's answer is shown first and down
    by `bias` when it is shown second."""
    verdicts = []
    for number in range(count):
        a_first = "first" if rng.random() < 0.5 + gap + bias else "second"
        b_first = "second" if rng.random() < 0.5 + gap - bias else "first"
        verdicts.append((f"s{number:04d}", a_first, b_first))
    return verdicts
