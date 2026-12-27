"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded world of customers, tiers, and tickets in which a training set
is built both ways. The lesson files do not import this module, and they run
without it."""
import datetime
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "as_of"
FIXTURES = HERE.parent / "fixtures"

# The seeded world: 600 customers over 360 days from January 1, 2026. Each customer has a lean of its own toward
# escalation and opens 1 to 10 tickets; a ticket that is marked urgent escalates more often. The tickets of the first
# 240 days are the training set, and those of the last 120 days are what the model meets afterwards. In the world
# called "cause", support moves a standard customer to priority after an escalation, four times in five: on the
# same day, or up to five days later. In the world called "chance", one customer in three is moved to priority on a day that has nothing to do
# with its tickets, and a priority customer escalates less. One customer in ten has a record that begins on a
# later day than day 0, and a customer who was raised before that day has a record that begins as priority. A
# raise is written down up to nine days after it comes into force. All of it is made up: it shows what the two joins do in one small world, and not how large
# the harm is in any real one.
RUN = {"seed": 14201, "customers": 600, "days": 360, "train": 240, "raised": 0.8, "risk": 0.25}
START = datetime.date(2026, 1, 1)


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


def day_of(number):
    """Day number 0 is January 1, 2026: a day as the lesson writes it."""
    return (START + datetime.timedelta(days=number)).isoformat()


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"], cause=True):
    """The seeded world: tickets as (ticket, customer, day, urgent, escalated) in the order of their days, and
    for each customer its changes of tier as (day, tier, the day the change was written down), in the order of
    the days. Every customer draws the same random numbers in both worlds, so the two differ only in why a tier
    changes."""
    rng = random.Random(seed)
    tickets, histories = [], {}
    for place in range(RUN["customers"]):
        name = f"c{place:03d}"
        lean = 0.04 + 0.5 * rng.random() ** 2
        begins = int(rng.random() * 200) if rng.random() < 0.1 else 0
        by_chance = int(rng.random() * RUN["days"]) if rng.random() < 0.33 else None
        history = [(begins, "standard", begins)]

        def raise_on(day, late):
            """The customer is priority from this day on. A raise from before the record begins is what the record begins with."""
            if day <= begins:
                history[0] = (begins, "priority", begins)
            else:
                history.append((day, "priority", day + late))

        for day in sorted(int(rng.random() * RUN["days"]) for _ in range(1 + int(rng.random() * 10))):
            urgent, roll, raised, wait, late = rng.random() < 0.35, rng.random(), rng.random(), int(rng.random() * 6), int(rng.random() * 10)
            helped = not cause and by_chance is not None and by_chance <= day
            if helped and history[-1][1] == "standard":
                raise_on(by_chance, late)
            escalated = roll < min(0.95, lean * (2.2 if urgent else 0.5) * (0.4 if helped else 1.0))
            tickets.append((name, day, urgent, escalated))
            if cause and escalated and history[-1][1] == "standard" and raised < RUN["raised"] and day + wait < RUN["days"]:
                raise_on(day + wait, late)
        if not cause and by_chance is not None and history[-1][1] == "standard":
            raise_on(by_chance, 0)
        histories[name] = tuple((day_of(day), tier, day_of(written)) for day, tier, written in history)
    tickets.sort(key=lambda ticket: (ticket[1], ticket[0]))
    return tuple((f"t{place:04d}", name, day_of(day), urgent, escalated) for place, (name, day, urgent, escalated) in enumerate(tickets)), histories


def two_parts(history):
    """A history as the worked example has it: (day, tier) for each change."""
    return [(day, tier) for day, tier, written in history]


def halves(tickets):
    """The tickets of the training days, and those that come afterwards."""
    cut = day_of(RUN["train"])
    return [ticket for ticket in tickets if ticket[2] < cut], [ticket for ticket in tickets if ticket[2] >= cut]
