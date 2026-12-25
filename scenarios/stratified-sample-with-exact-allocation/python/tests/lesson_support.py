"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the largest-remainder allocation written over exact fractions
(shares as fractions, floors, then the fractional parts ranked), and seeded
random sets of labeled tickets."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from math import floor
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "stratified_sample"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
LABELS = ["account", "billing", "outage", "security", "other"]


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


def exact_allocation(sizes, total):
    """Largest remainders over fractions: each class's exact share, its floor,
    and the units left over handed to the largest fractional parts, ties by name."""
    population = sum(sizes.values())
    shares = {label: Fraction(size * total, population) for label, size in sizes.items()}
    counts = {label: floor(share) for label, share in shares.items()}
    left = total - sum(counts.values())
    for label in sorted(sizes, key=lambda name: (-(shares[name] - counts[name]), name))[:left]:
        counts[label] += 1
    return counts, shares


def random_tickets(rng):
    """One to thirty tickets over one to five labels, in a shuffled order."""
    labels = LABELS[:rng.randint(1, 5)]
    tickets = [(f"x{index:02d}", rng.choice(labels)) for index in range(rng.randint(1, 30))]
    rng.shuffle(tickets)
    return tickets
