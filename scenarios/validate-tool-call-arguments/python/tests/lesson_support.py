"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent checker that classifies each argument by the exact
type of its value (where the lesson uses isinstance and builds sentences),
and seeded random tool calls."""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "tool_call_check"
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


def kinds(args, schema):
    """What is wrong with each argument, as a set of (name, kind) pairs. A
    value is a number only if its type is exactly int or float."""
    found = set()
    for name in set(schema) | set(args):
        if name not in schema:
            found.add((name, "unknown"))
            continue
        rule = schema[name]
        if name not in args:
            if not rule.get("optional"):
                found.add((name, "missing"))
            continue
        value = args[name]
        if rule["type"] == "number":
            if type(value) not in (int, float):
                found.add((name, "type"))
            elif "min" in rule and (math.isnan(value) or value < rule["min"]):
                found.add((name, "min"))
            elif "max" in rule and (math.isnan(value) or value > rule["max"]):
                found.add((name, "max"))
        elif type(value) is not str:
            found.add((name, "type"))
        elif "one_of" in rule and value not in rule["one_of"]:
            found.add((name, "one_of"))
    return found


def kinds_of(problems):
    """The (name, kind) pairs that a list of the lesson's sentences names."""
    found = set()
    for problem in problems:
        if problem.startswith("missing argument: "):
            found.add((problem.removeprefix("missing argument: "), "missing"))
        elif problem.startswith("unknown argument: "):
            found.add((problem.removeprefix("unknown argument: "), "unknown"))
        else:
            name, rest = problem.split(" must be ", 1)
            kind = "min" if rest.startswith("at least") else "max" if rest.startswith("at most") else "one_of" if rest.startswith("one of") else "type"
            found.add((name, kind))
    return found


ODD_VALUES = ["50", "", True, False, None, [1], {"a": 1}, 0, -20, 30, 49.5, 500, 500.01, 1e9, float("nan"), float("inf"), "late", "Late", "duplicate"]


def random_call(rng, schema):
    """A call that starts from sensible values and is then damaged at random:
    arguments dropped, added, or replaced by odd values."""
    args = {}
    for name, rule in schema.items():
        if rule["type"] == "number":
            args[name] = rng.choice([1, 20, 49.5, 300])
        else:
            args[name] = rng.choice(rule["one_of"]) if "one_of" in rule else f"T-{rng.randint(1000, 9999)}"
    for name in list(args):
        roll = rng.random()
        if roll < 0.15:
            del args[name]
        elif roll < 0.45:
            args[name] = rng.choice(ODD_VALUES)
    if rng.random() < 0.2:
        args[rng.choice(["note", "priority", "amount_cents"])] = rng.choice(ODD_VALUES)
    return args
