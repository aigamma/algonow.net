"""Shared by the lesson's tests: where the files are, how to run one alone,
a seeded set of tickets with a teacher that makes seeded faults, a reading of
a reply made another way, and a version that only checks the count of lines.
The lesson files do not import this module, and they run without it."""
import contextlib
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "by_id"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 2,000 tickets of six to ten words, asked ten in a call.
# The teacher says one of the four labels about each ticket, and it makes
# faults at seeded rates. It leaves a ticket out (8 in 1,000 tickets),
# writes a label that is none of the four (1 in 100 tickets), writes a
# ticket twice (2 in 100 calls, half of them with another label), swaps
# the labels of two neighbours while their ids stay (5 in 1,000 calls),
# begins with a line that is no answer (4 in 100 calls), and ends with one
# (3 in 100 calls). The draws do not depend on whether ids are asked for,
# so both ways of reading meet the same faults in their first 200 calls.
# All of this is made up: it shows what a way of reading does with such
# faults, and not how often a real teacher makes them.
RUN = {"seed": 13101, "tickets": 2000, "size": 10}
RATES = {"skip": 0.008, "garble": 0.01, "twice": 0.02, "swap": 0.005, "preface": 0.04, "closing": 0.03}
WORDS = ("refund", "invoice", "card", "login", "password", "seat", "plan", "export", "charge", "team", "key", "report")
LABELS = ("billing", "login", "refund", "other")


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


@functools.lru_cache(maxsize=None)
def seeded(seed=RUN["seed"], count=RUN["tickets"]):
    """The seeded tickets, and what the teacher says about each when it is asked alone."""
    rng = random.Random(seed)
    tickets, says = [], {}
    for place in range(count):
        name = f"k{place + 1:04d}"
        tickets.append((name, " ".join(WORDS[int(rng.random() * len(WORDS))] for _ in range(6 + int(rng.random() * 5)))))
        says[name] = LABELS[int(rng.random() * 4)]
    return tuple(tickets), says


def seeded_teacher(state, words):
    """A teacher for a measurement, in the place of the teacher of a lesson file. It answers from the seeded
    table and makes the seeded faults; `state` counts what happened."""
    def teacher(batch, call, with_ids=True):
        rng, rates, says = state["rng"], state["rates"], state["says"]
        state["calls"] += 1
        state["sent"] += words(batch)
        said = []
        for name, text in batch:
            skip, garble = rng.random() < rates["skip"], rng.random() < rates["garble"]
            if skip:
                state["skipped"] += 1
                continue
            said.append([name, says[name] + (" issue" if garble else "")])
        twice, other, first, swap, preface, closing, where = (rng.random() < rates["twice"], rng.random() < 0.5, rng.random() < 0.5, rng.random() < rates["swap"],
                                                              rng.random() < rates["preface"], rng.random() < rates["closing"], rng.random())
        if swap and len(said) > 1:
            at = int(where * (len(said) - 1))
            said[at][1], said[at + 1][1] = said[at + 1][1], said[at][1]
            if said[at][1] != said[at + 1][1]:
                state["swapped"] += 2
        if twice and said:
            at = int(where * len(said))
            name, label = said[at]
            if other:
                # The teacher says two things about one ticket. Which of the two lines holds what it says when it
                # is asked alone is a matter of chance.
                slip = LABELS[(LABELS.index(label.split()[0]) + 1) % 4]
                state["conflicts"] += 1
                said[at:at + 1] = [[name, slip], [name, label]] if first else [[name, label], [name, slip]]
            else:
                said.insert(at + 1, [name, label])
        lines = [f"{name}: {label}" if with_ids else label for name, label in said]
        if preface:
            lines = ["Here are the labels:"] + lines
        if closing:
            lines = lines + ["Let me know if you need anything else."]
        state["received"] += sum(len(line.split()) for line in lines)
        return lines
    return teacher


@contextlib.contextmanager
def played(module, state, size, words):
    """Put the seeded teacher, the seeded table, and another size of a call in the place of a lesson file's own."""
    before = module.teacher, module.SIZE, module.SAYS
    module.teacher, module.SIZE, module.SAYS = seeded_teacher(state, words), size, state["says"]
    try:
        yield module
    finally:
        module.teacher, module.SIZE, module.SAYS = before


def by_count(module, tickets):
    """Position, with a check of the count: a reply whose number of lines is not the number of tickets of the call
    is refused, and the whole call is asked again, at most ROUNDS times."""
    labels, counts = {}, {"calls": 0, "asked": 0, "refused": 0}
    waiting = module.batches(list(tickets), module.SIZE)
    for _ in range(module.ROUNDS):
        again = []
        for batch in waiting:
            lines = module.teacher(batch, counts["calls"], False)
            counts["calls"] += 1
            counts["asked"] += len(batch)
            if len(lines) != len(batch):
                counts["refused"] += 1
                again.append(batch)
                continue
            for (name, text), line in zip(batch, lines, strict=True):
                labels[name] = line
        waiting = again
        if not waiting:
            break
    return labels, counts, [ticket for batch in waiting for ticket in batch]


def measure(module, how, size=RUN["size"], seed=RUN["seed"], **rates):
    """One way of reading over the seeded tickets. Calls, tickets with a label and without, labels that are not
    what the teacher says about that ticket (and among them texts that are no label at all), tickets asked again,
    and the words sent and received."""
    tickets, says = seeded(seed)
    state = {"rng": random.Random(seed + 1), "rates": {**RATES, **rates}, "says": says, "calls": 0, "sent": 0, "received": 0, "skipped": 0, "swapped": 0, "conflicts": 0}
    words = getattr(module, "prompt", None)
    with played(module, state, size, (lambda batch: len(words(batch).split())) if words else (lambda batch: 0)):
        if how == "shipped":
            labels, calls = module.as_shipped(list(tickets))
            asked = len(tickets)
        elif how == "count":
            labels, counts, left = by_count(module, tickets)
            asked = counts["asked"]
        else:
            labels, counts, left = module.by_the_rule(list(tickets))
            asked = counts["asked"]
    return {"calls": state["calls"], "labels": len(labels), "none": len(tickets) - len(labels), "wrong": sum(1 for name, label in labels.items() if label != says[name]),
            "no label": sum(1 for label in labels.values() if label not in LABELS), "again": asked - len(tickets), "sent": state["sent"], "received": state["received"],
            "swapped": state["swapped"], "conflicts": state["conflicts"]}


def read_another_way(batch, lines, labels=LABELS):
    """The labels of one reply by id, from a list of pairs: of the lines whose id is of the call and whose label
    is a label, the first for each id. The labels, and the number of lines that did not count."""
    names = {name for name, text in batch}
    pairs = [tuple(line.split(": ", 1)) for line in lines if ": " in line]
    good = [(name, label) for name, label in pairs if name in names and label in labels]
    found = {}
    for name, label in good:
        found.setdefault(name, label)
    return found, len(lines) - len(found)


def answer_another_way(batch, lines, labels=LABELS):
    """The practice answer another way: an id gets a label when every line that counts for it holds the same one."""
    names = {name for name, text in batch}
    said = {}
    for line in lines:
        name, colon, label = line.partition(": ")
        if name in names and label in labels:
            said.setdefault(name, []).append(label)
    return {name: given[0] for name, given in said.items() if len(set(given)) == 1}


def reply(rng, batch, labels=LABELS):
    """A seeded reply for the readers: lines with a known id, an unknown id, a label that is none, no colon at
    all, and ids that come twice."""
    lines = []
    for _ in range(int(rng.random() * (len(batch) + 4))):
        pick = rng.random()
        name = batch[int(rng.random() * len(batch))][0] if batch and pick < 0.8 else "zz"
        label = labels[int(rng.random() * len(labels))] if rng.random() < 0.85 else "unsure"
        lines.append(f"{name}: {label}" if rng.random() < 0.9 else f"{name} {label}")
    return lines
