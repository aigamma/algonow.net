"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a gate written another way (with sets in place of lists), the gate
as a first attempt writes it (with two rates and a tolerance), and seeded
candidates for a release."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "release_gate"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7301, "candidates": 5000, "must": 20, "other": 100, "baseline_fails": 20, "fixed": 0.30, "broken": 0.03, "must_broken": 0.02, "allowed": 2}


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


def gate_another_way(baseline, candidate, must, other, allowed, ran=None):
    """The reasons to block, another way: the failures as sets, the
    cases that the others lose as a difference of two sets of failures,
    and with `ran` a must-pass case that did not run."""
    failed = set(candidate)
    reasons = []
    for case in must:
        if ran is not None and case not in set(ran):
            reasons.append(f"must-pass case {case} did not run")
        elif case in failed:
            reasons.append(f"must-pass case {case} fails")
    lost = len(set(other) & failed) - len(set(other) & set(baseline))
    if lost > allowed:
        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")
    return reasons


def gate_by_rates(baseline, candidate, must, other, tolerance):
    """The gate as a first attempt writes it: the other cases as two
    rates, and their difference compared with a tolerance. The
    difference is a floating point number."""
    reasons = [f"must-pass case {case} fails" for case in must if case in candidate]
    drop = (len(other) - sum(1 for case in other if case in baseline)) / len(other) - (len(other) - sum(1 for case in other if case in candidate)) / len(other)
    if drop > tolerance:
        reasons.append(f"the other cases drop by {100 * drop:.1f} points")
    return reasons


def shipped_another_way(baseline, candidate, cases):
    """What shipped, another way: fewer failures or as many, counted as sets."""
    return len(set(cases) & set(candidate)) <= len(set(cases) & set(baseline))


def candidates(seed=RUN["seed"], count=RUN["candidates"]):
    """Seeded candidates for a release. There are 20 must-pass cases, which
    the baseline passes, and 100 others, of which it fails 20. In each
    candidate a failure of the baseline is fixed with a chance of 30 in
    100, another case of the others breaks with a chance of 3 in 100, and
    a must-pass case breaks with a chance of 2 in 100. Returns (must,
    other, baseline, runs): the two lists of cases, the failures of the
    baseline, and the list of failures of each candidate."""
    rng = random.Random(seed)
    must = [f"m{number:02d}" for number in range(RUN["must"])]
    other = [f"o{number:03d}" for number in range(RUN["other"])]
    baseline = other[:RUN["baseline_fails"]]
    runs = []
    for _ in range(count):
        failed = [case for case in must if rng.random() < RUN["must_broken"]]
        for case in other:
            if case in baseline:
                if rng.random() >= RUN["fixed"]:
                    failed.append(case)
            elif rng.random() < RUN["broken"]:
                failed.append(case)
        runs.append(failed)
    return must, other, baseline, runs
