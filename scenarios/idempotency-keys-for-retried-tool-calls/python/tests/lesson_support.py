"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent count of what each server pays (plain arithmetic on
the refunds, where the lesson replays every request), and seeded random
refunds sent over a network that loses replies."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "idempotent_calls"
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


def arithmetic(refunds):
    """What each server pays, without sending anything: a server that pays on
    every request pays a refund once for each attempt, and a server with keys
    pays it once. Returns (payments, cents) for each."""
    attempts = [refund["lost"] + 1 for refund in refunds]
    every_request = (sum(attempts), sum(refund["cents"] * count for refund, count in zip(refunds, attempts)))
    once = (len(refunds), sum(refund["cents"] for refund in refunds))
    return every_request, once


def total(ledger):
    return len(ledger), sum(cents for _, cents in ledger)


def random_refunds(rng, count, loss):
    """Refunds on tickets of their own, each sent until a reply gets through
    a network that loses a reply with probability `loss`."""
    refunds = []
    for number in range(count):
        lost = 0
        while rng.random() < loss and lost < 6:
            lost += 1
        refunds.append({"ticket": f"R-{number:04d}", "cents": rng.randint(100, 20000), "lost": lost})
    return refunds
