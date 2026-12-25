"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent count of leaked tickets (with a Counter, where the
lesson uses a set), an independent walk of the customers with running totals,
a lookup table that reads no ticket (the probe that shows what a leak does to
a score), and seeded random ticket sets."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "group_split"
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


def ids(tickets):
    return [ticket["id"] for ticket in tickets]


def shuffled(items, seed):
    """A seeded shuffle of a copy, the way the lesson files do it."""
    copy = list(items)
    random.Random(seed).shuffle(copy)
    return copy


def leak_count(train, valid):
    """How many validation tickets have a customer with at least one ticket in
    train, counted from a tally of the train side."""
    tally = Counter(ticket["customer"] for ticket in train)
    return sum(1 for ticket in valid if tally[ticket["customer"]] > 0)


def walk(tickets, order, target):
    """Walk the customers in `order` with running totals: a customer is held
    out whole when the tickets held so far plus its own stay within the
    target. Returns the steps and the ids of both sides."""
    size = Counter(ticket["customer"] for ticket in tickets)
    held = 0
    steps = []
    chosen = set()
    for customer in order:
        fits = held + size[customer] <= target
        if fits:
            held += size[customer]
            chosen.add(customer)
        steps.append({"customer": customer, "size": size[customer], "fits": fits, "held": held})
    by_customer = {customer: [ticket["id"] for ticket in tickets if ticket["customer"] == customer] for customer in order}
    valid = [ticket_id for customer in order if customer in chosen for ticket_id in by_customer[customer]]
    train = [ticket_id for customer in order if customer not in chosen for ticket_id in by_customer[customer]]
    return steps, train, valid


def lookup_table_score(train, valid):
    """How many validation tickets a lookup table gets right. It has stored
    each customer's most common label in train, reads no ticket at all, and
    has no answer for a customer it has not seen."""
    usual = {}
    for ticket in train:
        usual.setdefault(ticket["customer"], Counter())[ticket["label"]] += 1
    return sum(1 for ticket in valid if ticket["customer"] in usual and usual[ticket["customer"]].most_common(1)[0][0] == ticket["label"])


def random_tickets(rng, customers):
    """Tickets the way a support export looks: a few customers write often and
    most write once or twice, each mostly about one kind of problem, and the
    rows come in the order they arrived."""
    tickets = []
    names = set()
    while len(names) < customers:
        names.add(f"c{rng.randrange(10 ** 6):06d}")     # other names in every set, so a hash of the name varies too
    for name in sorted(names):
        usual = rng.choice(["billing", "bug", "access"])
        for _ in range(1 + int(rng.expovariate(1 / 2))):
            label = usual if rng.random() < 0.8 else rng.choice(["billing", "bug", "access"])
            tickets.append({"customer": name, "label": label})
    rng.shuffle(tickets)
    for number, ticket in enumerate(tickets, start=1):
        ticket["id"] = f"x{number:03d}"
    return tickets
