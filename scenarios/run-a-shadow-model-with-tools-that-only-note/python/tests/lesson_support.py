"""Shared by the lesson's tests: where the files are, how to run one alone,
and six thousand seeded tickets. The lesson files do not import this
module, and they run without it."""
import contextlib
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

from shadow_run import solution

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "shadow_run"
FIXTURES = HERE.parent / "fixtures"

# The seeded tickets. Each asks for the money of one order back; the order was delivered some days ago (one day and
# more, 29 on average), and the sum is one of eight prices. The live model answers every ticket, and the candidate
# answers every tenth one in its shadow. All of it is made up: the numbers show what a shadow that runs the same
# tools does on a stream like this, and not what any real model or shop does.
RUN = {"seed": 15201, "tickets": 6000, "every": 10}
PRICES = [900, 1500, 2400, 3900, 5200, 8900, 12900, 24900]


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
def world(seed=RUN["seed"], tickets=RUN["tickets"]):
    """The days since each order was delivered, and the stream of tickets: the order and the cents."""
    rng = random.Random(seed)
    orders = {}
    stream = []
    for number in range(tickets):
        order = f"o{number:05d}"
        orders[order] = int(rng.expovariate(1 / 28)) + 1
        stream.append((order, rng.choice(PRICES)))
    return orders, tuple(stream)


@contextlib.contextmanager
def loaded(module, orders=None):
    """A lesson module with another table of orders, an empty ledger, and a look-up that counts its calls. The
    module is put back as it was afterwards, whatever happened."""
    kept_orders, kept_ledger, kept_tools = dict(module.ORDERS), list(module.LEDGER), dict(module.TOOLS)
    counts = {"lookups": 0}

    def counted(order):
        counts["lookups"] += 1
        return kept_tools["look_up"](order)

    if orders is not None:
        module.ORDERS.clear()
        module.ORDERS.update(orders)
    module.LEDGER.clear()
    module.TOOLS["look_up"] = counted
    try:
        yield counts
    finally:
        module.ORDERS.clear()
        module.ORDERS.update(kept_orders)
        module.LEDGER[:] = kept_ledger
        module.TOOLS.clear()
        module.TOOLS.update(kept_tools)


def cents_of(payments):
    return sum(cents for order, cents in payments)


@functools.lru_cache(maxsize=None)
def measured(how, seed=RUN["seed"], tickets=RUN["tickets"], every=RUN["every"]):
    """Serve the seeded stream with the lesson's own answer function: every ticket by the live model, and every
    `every`-th ticket by the candidate as well, in its shadow. `how` is "shipped" (the shadow run gets no list for
    notes) or "rule" (it gets one)."""
    orders, stream = world(seed, tickets)
    notes = [] if how == "rule" else None
    by_live = {}
    mirrored = []
    models = 0
    with loaded(solution, orders) as counts:
        for number, (order, cents) in enumerate(stream):
            models += 1
            for name, arguments in solution.answer(order, cents, solution.live):
                by_live[arguments["order"]] = arguments["cents"]
            if number % every == 0:
                mirrored.append(order)
                models += 1
                solution.answer(order, cents, solution.candidate, notes)
        ledger = list(solution.LEDGER)
        lookups = counts["lookups"]
    twice, unasked = solution.wrongly(ledger, set(by_live))
    paid = dict(ledger)
    would = {} if notes is None else {arguments["order"]: arguments["cents"] for name, arguments in notes}
    both = [order for order in mirrored if order in would and order in by_live]
    more = [order for order in mirrored if order in would and order not in by_live]
    fewer = [order for order in mirrored if order not in would and order in by_live]
    return {"tickets": len(stream), "mirrored": len(mirrored), "models": models, "lookups": lookups,
            "payments": len(ledger), "cents": cents_of(ledger), "live": len(by_live), "live cents": sum(by_live.values()),
            "twice": len(twice), "twice cents": sum(by_live[order] for order in twice), "unasked": len(unasked), "unasked cents": sum(paid[order] for order in unasked),
            "notes": 0 if notes is None else len(notes), "both": len(both), "more": len(more), "more cents": sum(would[order] for order in more),
            "fewer": len(fewer), "fewer cents": sum(by_live[order] for order in fewer), "neither": len(mirrored) - len(both) - len(more) - len(fewer)}


@functools.lru_cache(maxsize=None)
def truth(seed=RUN["seed"], tickets=RUN["tickets"]):
    """Over every ticket of the stream, and with no tool at all: how many the two models would answer differently."""
    orders, stream = world(seed, tickets)
    differ = 0
    for order, cents in stream:
        if bool(solution.live(order, cents, orders[order])) != bool(solution.candidate(order, cents, orders[order])):
            differ += 1
    return differ
