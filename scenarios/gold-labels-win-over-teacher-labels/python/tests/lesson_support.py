"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the two merges stated ticket by ticket (no dictionary is written
over another in them), seeded random sets of labels, and a simulated
labeling run in which the true label of every ticket is known."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "gold_first"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 4701, "tickets": 10000}

INTENTS = ["refund", "chargeback", "billing", "login", "shipping", "other"]
MIX = [0.22, 0.08, 0.20, 0.18, 0.20, 0.12]
# How often the teacher is right for a ticket of each intent, and what it says when it is wrong.
RIGHT = {"refund": 0.93, "chargeback": 0.55, "billing": 0.92, "login": 0.97, "shipping": 0.95, "other": 0.85}
CONFUSED = {"refund": "chargeback", "chargeback": "refund", "billing": "refund", "login": "other", "shipping": "other", "other": "billing"}
# How likely a ticket is to be checked by hand, by what the teacher said about it: the audit looks hardest at money.
AUDIT = {"refund": 0.16, "chargeback": 0.30, "billing": 0.06, "login": 0.02, "shipping": 0.02, "other": 0.04}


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


def run_with_hash_seed(arguments, seed):
    """Run Python with a chosen seed for the hashes of text, so that the
    order in which a set of names is walked is a known one. (python -I
    would ignore the variable that sets the seed, so -I is left out here.)"""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
    env["PYTHONHASHSEED"] = str(seed)
    return subprocess.run([sys.executable, "-S", *arguments], cwd=PACKAGE, env=env, capture_output=True, text=True, timeout=60)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def table_by_rule(gold, teacher):
    """The rule, ticket by ticket: the gold label if a person gave one,
    and the teacher's label otherwise, each with its source."""
    table = {}
    for ticket in set(gold) | set(teacher):
        table[ticket] = (gold[ticket], "gold") if ticket in gold else (teacher[ticket], "teacher")
    return table


def table_as_shipped(gold, teacher):
    """What shipped, ticket by ticket: the teacher's label if the teacher
    gave one, and the gold label only where it did not."""
    return {ticket: teacher[ticket] if ticket in teacher else gold[ticket] for ticket in set(gold) | set(teacher)}


def differing(gold, teacher):
    """The tickets with two different labels, as a set of (ticket, gold label, teacher label)."""
    return {(ticket, gold[ticket], teacher[ticket]) for ticket in set(gold) & set(teacher) if gold[ticket] != teacher[ticket]}


def random_labels(rng, pool=30):
    """Gold labels and teacher labels for some of `pool` tickets: about
    four in five have a teacher label, about one in three a gold one, and
    the order of the tickets in each dictionary is shuffled."""
    tickets = [f"k{number:02d}" for number in range(pool)]
    gold, teacher = {}, {}
    order = list(tickets)
    rng.shuffle(order)
    for ticket in order:
        if rng.random() < 0.8:
            teacher[ticket] = rng.choice(INTENTS[:4])
    rng.shuffle(order)
    for ticket in order:
        if rng.random() < 0.35:
            gold[ticket] = teacher[ticket] if ticket in teacher and rng.random() < 0.6 else rng.choice(INTENTS[:4])
    return gold, teacher


def simulated_labels(seed=RUN["seed"], count=RUN["tickets"]):
    """The true intent of every ticket, the label of a teacher that is
    weakest on chargebacks, and the gold labels of an audit that checks by
    hand mostly what the teacher called a refund or a chargeback. A gold
    label is the true intent."""
    rng = random.Random(seed)
    truth, teacher, gold = {}, {}, {}
    for number in range(count):
        ticket = f"t{number:05d}"
        roll, total = rng.random(), 0.0
        intent = INTENTS[-1]
        for name, share in zip(INTENTS, MIX):
            total += share
            if roll < total:
                intent = name
                break
        truth[ticket] = intent
        teacher[ticket] = intent if rng.random() < RIGHT[intent] else CONFUSED[intent]
        if rng.random() < AUDIT[teacher[ticket]]:
            gold[ticket] = intent
    return truth, teacher, gold
