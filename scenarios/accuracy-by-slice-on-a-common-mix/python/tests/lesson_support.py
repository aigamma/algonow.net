"""Shared by the lesson's two test modules: run one file alone in an empty
directory, every accuracy recounted ticket by ticket in exact fractions (where
the lesson adds up rows of counts in floats), and seeded random tables of
results."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "slice_accuracy"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
SLICES = ["billing", "outage", "account", "refund"]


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


def tickets(results):
    """Every ticket on its own: (prompt, slice, was it right)."""
    return [(name, part, index < hits) for name, part, hits, count in results for index in range(count)]


def exact_overall(results, prompt):
    mine = [right for name, _, right in tickets(results) if name == prompt]
    return Fraction(sum(mine), len(mine))


def exact_by_slice(results, prompt):
    rates = {}
    for part in dict.fromkeys(part for name, part, _ in tickets(results) if name == prompt):
        mine = [right for name, where, right in tickets(results) if name == prompt and where == part]
        rates[part] = Fraction(sum(mine), len(mine))
    return rates


def exact_on_mix(results, prompt, mix):
    rates = exact_by_slice(results, prompt)
    return sum(Fraction(str(share)) * rates[part] for part, share in mix.items())


def exact_pooled_mix(results):
    everything = tickets(results)
    return {part: Fraction(sum(1 for _, where, _ in everything if where == part), len(everything)) for part in dict.fromkeys(part for _, part, _ in everything)}


def random_results(rng, prompts=("A", "B")):
    """Rows for two prompts over two to four slices, one to forty tickets each,
    with an occasional second row for the same prompt and slice."""
    parts = SLICES[:rng.randint(2, 4)]
    rows = []
    for name in prompts:
        for part in parts:
            for _ in range(2 if rng.random() < 0.2 else 1):
                count = rng.randint(1, 40)
                rows.append((name, part, rng.randint(0, count), count))
    rng.shuffle(rows)
    return rows, parts


def random_mix(rng, parts):
    """Shares in tenths that add up to 1."""
    cuts = sorted(rng.randint(0, 10) for _ in range(len(parts) - 1))
    edges = [0] + cuts + [10]
    return {part: (edges[index + 1] - edges[index]) / 10 for index, part in enumerate(parts)}
