"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded world of support tasks with two made-up agents that work on
them. The lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "end_state"
FIXTURES = HERE.parent / "fixtures"

# The seeded world: 2,000 tasks, each on a world of 12 orders that are paid or shipped. A task is 2 to 4 jobs on
# different orders: refund an order and tell the customer; cancel a paid order; give a shipped order a new address
# and ship it again; or tell the customer of a delay. The reference is the calls of the jobs, one job after another.
# Two agents are made up. The careful one looks an order up before 8 jobs in 10, does the jobs in another order in
# half of its runs, and slips in 1 run in 10. The terse one makes the reference calls, and slips in 3 runs in 10.
# A slip is one of four: a call on another order, a call that is forgotten, a cancel that nobody asked for, or the
# second shipment sent before the address is changed. None of this is a real agent: the numbers show how graders
# differ on runs like these, and not how any real agent behaves.
RUN = {"seed": 14501, "tasks": 2000, "orders": 12, "careful": [0.8, 0.5, 0.10], "terse": [0.0, 0.0, 0.30]}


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


# The tools of the seeded world. Each one refuses what a real one would refuse, and then changes nothing.
def lookup(state, order):
    return state["orders"].get(order, "no such order")


def refund(state, order):
    if state["orders"].get(order) in ("paid", "shipped"):
        state["orders"][order] = "refunded"


def cancel(state, order):
    if state["orders"].get(order) == "paid":
        state["orders"][order] = "cancelled"


def email(state, order, kind):
    state["emails"].add((order, kind))


def move(state, order, address):
    if order in state["address"]:
        state["address"][order] = address


def reship(state, order):
    if state["orders"].get(order) == "shipped":
        state["shipments"].add((order, state["address"][order]))


WORLD_TOOLS = {"lookup": lookup, "refund": refund, "cancel": cancel, "email": email, "move": move, "reship": reship}


def mixed(rng, items):
    """The items in a seeded order."""
    items = list(items)
    for place in range(len(items) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        items[place], items[other] = items[other], items[place]
    return items


def task(rng):
    """A seeded world and the jobs of one task on it."""
    names = [f"o{place:02d}" for place in range(RUN["orders"])]
    start = {"orders": {name: ("paid" if rng.random() < 0.6 else "shipped") for name in names}, "emails": set(),
             "address": {name: f"a{place}" for place, name in enumerate(names)}, "shipments": set()}
    jobs = []
    for name in mixed(rng, names)[:2 + int(rng.random() * 3)]:
        status, roll = start["orders"][name], rng.random()
        if status == "shipped" and roll < 0.4:
            jobs.append([("move", name, f"new{name[1:]}"), ("reship", name)])
        elif roll < 0.7:
            jobs.append([("refund", name), ("email", name, "refunded")])
        elif status == "paid":
            jobs.append([("cancel", name)])
        else:
            jobs.append([("email", name, "delayed")])
    return start, jobs


def run_of(rng, start, jobs, reads, shuffle, slip):
    """The calls of one made-up run of a task, and the kind of its slip ("none" for a run with no slip)."""
    jobs = [list(job) for job in jobs]
    if rng.random() < shuffle:
        jobs = mixed(rng, jobs)
    kind = "none"
    if rng.random() < slip:
        kind = ["wrong order", "forgot", "extra", "swapped"][int(rng.random() * 4)]
        if kind == "swapped" and not any(job[0][0] == "move" for job in jobs):
            kind = "forgot"
    calls = []
    for job in jobs:
        if rng.random() < reads:
            calls.append(("lookup", job[0][1]))
        calls.extend(job)
    names = sorted(start["orders"])
    writes = [place for place, call in enumerate(calls) if call[0] != "lookup"]
    if kind == "wrong order":
        place = writes[int(rng.random() * len(writes))]
        others = [name for name in names if name != calls[place][1]]
        calls[place] = (calls[place][0], others[int(rng.random() * len(others))]) + calls[place][2:]
    elif kind == "forgot":
        del calls[writes[int(rng.random() * len(writes))]]
    elif kind == "extra":
        calls.insert(int(rng.random() * (len(calls) + 1)), ("cancel", names[int(rng.random() * len(names))]))
    elif kind == "swapped":
        for place in range(len(calls) - 1):
            if calls[place][0] == "move" and calls[place + 1][0] == "reship":
                calls[place], calls[place + 1] = calls[place + 1], calls[place]
                break
    return calls, kind


@functools.lru_cache(maxsize=None)
def runs(agent, seed=RUN["seed"]):
    """The 2,000 seeded runs of one agent: for each, the start, the reference calls, the calls of the run, and the
    kind of its slip."""
    rng = random.Random(seed + (0 if agent == "careful" else 50))
    reads, shuffle, slip = RUN[agent]
    out = []
    for _ in range(RUN["tasks"]):
        start, jobs = task(rng)
        calls, kind = run_of(rng, start, jobs, reads, shuffle, slip)
        out.append((start, [call for job in jobs for call in job], calls, kind))
    return tuple(out)


def plain(state):
    """A state with lists in place of its sets, so that it can be written as JSON and compared."""
    return {key: (sorted(list(pair) for pair in value) if isinstance(value, set) else value) for key, value in state.items()}
