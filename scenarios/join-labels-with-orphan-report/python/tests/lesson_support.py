"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent join that classifies each ticket by scanning the
whole label list (where the lesson groups the labels in a dictionary first),
and seeded random tables of tickets and label rows."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "label_join"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
CLASSES = ["billing", "account", "outage"]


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


def scan_join(tickets, labels):
    """The same join, one ticket at a time: collect its labels by scanning
    every label row, then decide what the ticket is."""
    rows, unlabeled, agreeing, conflicts = [], [], [], {}
    for ticket_id, text in tickets:
        given = [label for label_id, label in labels if label_id == ticket_id]
        if not given:
            unlabeled.append(ticket_id)
        elif any(label != given[0] for label in given):
            conflicts[ticket_id] = given
        else:
            rows.append((ticket_id, text, given[0]))
            if len(given) > 1:
                agreeing.append(ticket_id)
    ticket_ids = [ticket_id for ticket_id, _ in tickets]
    orphans = sorted({label_id for label_id, _ in labels if label_id not in ticket_ids})
    return rows, {"unlabeled": unlabeled, "orphans": orphans, "agreeing": agreeing, "conflicts": conflicts}


def label_rows_by_fate(labels, rows, report):
    """How many label rows were used, were part of a conflict, or had no ticket."""
    joined = {ticket_id for ticket_id, _, _ in rows}
    used = sum(1 for label_id, _ in labels if label_id in joined)
    in_conflict = sum(1 for label_id, _ in labels if label_id in report["conflicts"])
    without_ticket = sum(1 for label_id, _ in labels if label_id in report["orphans"])
    return used, in_conflict, without_ticket


def random_tables(rng):
    """Zero to twelve tickets with different ids, and zero to twenty label
    rows that mostly point at them, sometimes twice, sometimes at nothing."""
    count = rng.randint(0, 12)
    tickets = [(f"k{number}", f"text {number}") for number in range(count)]
    labels = []
    for _ in range(rng.randint(0, 20)):
        label_id = f"k{rng.randint(0, count + 2)}"          # a few ids beyond the tickets
        labels.append((label_id, rng.choice(CLASSES if rng.random() < 0.5 else CLASSES[:1])))
    rng.shuffle(tickets)
    return tickets, labels
