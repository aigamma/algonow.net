"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded week of events from three sources that write their times in
three units. The lesson files do not import this module, and they run without
it."""
import functools
import os
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "stamp_units"
FIXTURES = HERE.parent / "fixtures"
DAY = 86400

# The seeded week. 20,000 events happen in the seven days from the first day of 2026, at moments drawn evenly. The api
# sends 5 of 10 events and writes seconds with three places, the web client sends 3 and writes whole milliseconds,
# and the export of the warehouse sends 2 and writes whole microseconds. From the fifth day on the api writes
# milliseconds too: it was upgraded. A few clocks are wrong: 4 stamps in 1,000 were never set and are zero, 2 in 1,000
# come from a clock twenty years behind, 1 in 1,000 from one that is seventy three years ahead, and 2 in 1,000 from
# one that is thirty days behind. The window of the week runs from the launch of the product, on the first day of
# 2024, to the end of the day after the week.
#
# The events are made up: the numbers show what each way of reading a stamp does in this week, and not how many
# clocks of a real product are wrong.
RUN = {"seed": 17201, "events": 20000, "first": 1767225600, "days": 7, "sources": (("api", 5, "seconds"), ("web", 3, "milliseconds"), ("export", 2, "microseconds")), "change": ("api", 4, "milliseconds"),
       "faults": (("never set", 0.004), ("twenty years behind", 0.002), ("far ahead", 0.001), ("a month behind", 0.002)), "start": 1704067200, "slack": 1}
PER = {"seconds": 1, "milliseconds": 1000, "microseconds": 1000000}
SHIFT = {"twenty years behind": -7305 * DAY, "far ahead": 26663 * DAY, "a month behind": -30 * DAY}

# The lesson files are run in a time zone five and a half hours ahead of UTC (TZ in the POSIX form, which Python reads
# on Windows as well). A file that wrote the time of the machine where it should write UTC then prints other moments
# than the expected output on every machine, also on one whose clock is set to UTC, where the two would be the same.
ZONE = {**os.environ, "TZ": "IST-5:30"}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120, env=ZONE)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120, env=ZONE)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def window():
    """The window of the seeded week, in seconds: from the launch to the end of the day after the week."""
    return RUN["start"], RUN["first"] + (RUN["days"] + RUN["slack"]) * DAY


@functools.lru_cache(maxsize=None)
def week(seed=RUN["seed"], change=True):
    """The events of one seeded week, in the order they were drawn: for each its id, its source, its stamp as it was
    written, the moment it happened in seconds, the unit its source wrote, and what is wrong with its clock."""
    rng = random.Random(seed)
    names, shares, units = [name for name, share, unit in RUN["sources"]], [share for name, share, unit in RUN["sources"]], {name: unit for name, share, unit in RUN["sources"]}
    made = []
    for number in range(RUN["events"]):
        when = RUN["first"] + rng.random() * RUN["days"] * DAY
        source = rng.choices(names, shares)[0]
        unit = units[source]
        if change and source == RUN["change"][0] and when >= RUN["first"] + RUN["change"][1] * DAY:
            unit = RUN["change"][2]
        drawn, fault, clock, edge = rng.random(), "none", when, 0.0
        for name, share in RUN["faults"]:
            edge += share
            if drawn < edge:
                fault, clock = name, 0.0 if name == "never set" else when + SHIFT[name]
                break
        made.append({"id": number, "source": source, "stamp": round(clock, 3) if unit == "seconds" else int(clock * PER[unit]), "when": when, "unit": unit, "fault": fault})
    return made


def by_size(stamp):
    """A rival: a stamp above a hundred thousand million is taken for milliseconds, and every other for seconds."""
    return (stamp / 1000, "milliseconds") if stamp > 1e11 else (stamp, "seconds")


def by_source(event):
    """A rival: each source has the unit that it wrote when the table was made."""
    unit = {name: unit for name, share, unit in RUN["sources"]}[event["source"]]
    return event["stamp"] / PER[unit], unit


def by_digits(stamp):
    """A rival, and a second way to find the unit: ten digits before the point are seconds, thirteen milliseconds
    and sixteen microseconds; any other number of digits is read as seconds."""
    unit = {10: "seconds", 13: "milliseconds", 16: "microseconds"}.get(len(str(int(stamp))), "seconds")
    return stamp / PER[unit], unit


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], change=True):
    """Every way of reading the stamps of the seeded week, as [events filed under the day they happened, events set
    aside, events filed under another day, and of those the ones filed under a day of the week]."""
    from stamp_units import solution
    start, end = window()
    days = {int(event["when"] // DAY) for event in week(seed, change)}
    ways = {
        "as seconds": lambda event: solution.as_seconds(event["stamp"]),
        "by size": lambda event: by_size(event["stamp"]),
        "by source": by_source,
        "by digits": lambda event: by_digits(event["stamp"]),
        "the rule": lambda event: solution.in_window(event["stamp"], start, end),
    }
    found = {}
    for name, way in ways.items():
        right, aside, wrong, near = 0, 0, 0, 0
        for event in week(seed, change):
            try:
                seconds, unit = way(event)
            except ValueError:
                aside += 1
                continue
            day = int(seconds // DAY)
            if day == int(event["when"] // DAY):
                right += 1
            else:
                wrong += 1
                near += day in days
        found[name] = [right, aside, wrong, near]
    return found
