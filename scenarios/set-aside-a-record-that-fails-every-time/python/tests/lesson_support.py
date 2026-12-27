"""Shared by the lesson's tests: where the files are, how to run one alone,
a seeded stream with its faults, the outcome of a stream worked out without
a loop over runs, and a version of the rule that counts too late. The lesson
files do not import this module, and they run without it."""
import contextlib
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "set_aside"
FIXTURES = HERE.parent / "fixtures"

# The seeded stream: 5,000 refund tickets. 15 have an amount that is no
# number and 5 kill the process: these 20 fail every time. A write times out
# on 2 tries in 100, whatever the ticket. And three times the store of rows
# cannot be reached, for 6, 14, and 30 tries in a row, counted over all
# tries of a measurement. Every ticket belongs to one of 800 customers. All
# of this is made up: it shows what a count of tries does to a stream, and
# not how often a real stream fails. The seed is the second of its series:
# with the first, the first ticket that fails every time is one that kills
# the process, and a version that counts too late then looks no different
# from what shipped.
RUN = {"seed": 13002, "tickets": 5000, "bad": 15, "kills": 5, "blip": 0.02, "outages": ((1000, 6), (2500, 14), (4000, 30)), "customers": 800}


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
def stream(seed=RUN["seed"], count=RUN["tickets"], bad=RUN["bad"], kills=RUN["kills"], customers=RUN["customers"]):
    """The seeded tickets, the kind of each (good, bad for an amount that is no number, kill), and its customer."""
    rng = random.Random(seed)
    marks = {}
    while len(marks) < bad + kills:
        place = int(rng.random() * count)
        if place not in marks:
            marks[place] = "bad" if len(marks) < bad else "kill"
    tickets, kinds, owner = [], {}, {}
    for place in range(count):
        name = f"k{place + 1:04d}"
        kinds[name] = marks.get(place, "good")
        tickets.append((name, "n/a" if kinds[name] == "bad" else f"{1 + rng.random() * 99:.2f}"))
        owner[name] = int(rng.random() * customers)
    return tuple(tickets), kinds, owner


def world(seed=RUN["seed"], blip=RUN["blip"], outages=RUN["outages"]):
    """What a measurement hands to the work: the faults of the seeded stream, and counts of what happened."""
    return {"rng": random.Random(seed + 1), "tries": 0, "down": 0, "met": set(), "blip": blip, "outages": tuple(outages), "kinds": stream(seed)[1]}


def seeded_handle(ticket, state):
    """The work on one seeded ticket, in the place of the handle of a lesson file: an outage first, then a ticket
    that kills the process, then the amount as a number, and then a write that may time out."""
    name, amount = ticket
    state["tries"] += 1
    for start, length in state["outages"]:
        if start <= state["tries"] < start + length:
            state["down"] += 1
            state["met"].add(name)
            raise ConnectionError
    if state["kinds"][name] == "kill":
        raise MemoryError
    value = float(amount)
    if state["rng"].random() < state["blip"]:
        raise TimeoutError
    return value


@contextlib.contextmanager
def played(module, limit=None):
    """Put the seeded faults in the place of a lesson file's handle, and another limit if one is given."""
    before = module.handle, module.LIMIT
    module.handle = seeded_handle
    if limit is not None:
        module.LIMIT = limit
    try:
        yield module
    finally:
        module.handle, module.LIMIT = before


def measure(module, run, limit=None, most=100000, seed=RUN["seed"], **changes):
    """Run a lesson file's supervisor over the seeded stream. Runs, tickets written, tickets set aside (the good ones
    among them, and the ones that fail every time), the place, later tickets of a customer that were written while
    an earlier one of the same customer sits aside, and the good tickets set aside that had a try in an outage."""
    tickets, kinds, owner = stream(seed)
    state = world(seed, **changes)
    with played(module, limit):
        store, log = module.supervise(getattr(module, run) if isinstance(run, str) else run, list(tickets), state, most)
    good = sum(1 for name in store["aside"] if kinds[name] == "good")
    seen, late = set(), 0
    for name, amount in tickets:
        if name in store["aside"]:
            seen.add(owner[name])
        elif name in store["rows"] and owner[name] in seen:
            late += 1
    right = all(store["rows"][name] == float(amount) for name, amount in tickets if name in store["rows"])
    return {"runs": len(log), "written": len(store["rows"]), "good aside": good, "poison aside": len(store["aside"]) - good, "place": store["place"], "late": late, "down": state["down"], "right": right,
            "met": sum(1 for name in store["aside"] if kinds[name] == "good" and name in state["met"])}


def count_too_late(module):
    """A version of the rule that counts a failure after it has happened, in an except branch. It sees the faults
    that a process can catch, and never the one that kills it."""
    def run(tickets, store, state):
        place = store["place"]
        while place < len(tickets):
            name = tickets[place][0]
            tries = store["tries"].get(name, 0)
            if tries >= module.LIMIT:
                store["aside"][name] = tries
            else:
                try:
                    store["rows"][name] = module.handle(tickets[place], state)
                except (ValueError, TimeoutError, ConnectionError):
                    store["tries"][name] = tries + 1
                    raise
            place += 1
            store["place"] = place
    return run


def scripted(seed, count=12):
    """A small stream for the lesson's own handle: tickets, how often the write of each times out, and the ones
    that kill the process. An amount that is no number stands for a ticket that fails every time as well."""
    rng = random.Random(seed)
    tickets, blips, kills = [], {}, []
    for place in range(int(rng.random() * (count + 1))):
        name = f"s{place}"
        pick = rng.random()
        tickets.append((name, "n/a" if pick < 0.12 else f"{rng.random() * 50:.2f}"))
        if 0.12 <= pick < 0.2:
            kills.append(name)
        elif 0.2 <= pick < 0.55:
            blips[name] = 1 + int(rng.random() * 5)
    return tickets, blips, kills


def outcome(tickets, blips, kills, most, limit=None):
    """Where a stream ends, without a loop over runs. For each ticket in turn: how many runs die on it. With a
    limit that is the smaller of its failures and the limit, and it is passed when a run is left to pass it in.
    Without a limit (what shipped) a ticket that fails every time is never passed. The place, the names written,
    the tickets set aside with their counts, the count of tries for every ticket that was tried, and the runs."""
    used, place, rows, aside, tries = 0, 0, [], {}, {}
    for name, amount in tickets:
        always = name in kills or amount == "n/a"
        fails = blips.get(name, 0)
        if limit is None:
            need = most if always else fails
        else:
            need = limit if always else min(fails, limit)
        if used + need >= most:
            if limit is not None and most - used > 0:
                tries[name] = most - used
            return place, rows, aside, tries, most
        used += need
        if limit is not None:
            tries[name] = need if (always or fails >= limit) else fails + 1
        if limit is not None and (always or fails >= limit):
            aside[name] = limit
        else:
            rows.append(name)
        place += 1
    return place, rows, aside, tries, (used + 1 if tickets else 0)
