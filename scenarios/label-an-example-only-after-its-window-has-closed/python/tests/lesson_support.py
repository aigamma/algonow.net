"""Shared by the lesson's tests: where the files are, how to run one alone,
days counted another way, a label made another way, and a seeded history of
tickets whose escalations come days after they were opened."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile
from datetime import date, timedelta

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "label_window"
FIXTURES = HERE.parent / "fixtures"

# The seeded history: 100 tickets a day for 120 days, up to the day before the
# snapshot. A ticket is escalated with a chance of one in ten, after a delay
# with a mean of six days. Twenty days before the snapshot a new product is
# launched: from then on three tickets in ten are about it, and they are
# escalated with a chance of three in ten. The record of an escalation is
# entered up to five days late (used by one measurement only). All of these
# shares are made up.
RUN = {"seed": 11201, "start": "2025-12-01", "days": 120, "per_day": 100, "today": "2026-03-31", "launch": "2026-03-11",
       "window": 14, "new_share": 0.3, "rate": 0.10, "new_rate": 0.30, "mean_delay": 6.0, "longest_lag": 5}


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


LENGTHS = (31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)


def leap(year):
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)


def next_day(year, month, day):
    """The day after, on a calendar written out by hand."""
    last = 29 if month == 2 and leap(year) else LENGTHS[month - 1]
    if day < last:
        return year, month, day + 1
    if month < 12:
        return year, month + 1, 1
    return year + 1, 1, 1


def parts(day):
    return tuple(int(part) for part in day.split("-"))


def text(day):
    return "%04d-%02d-%02d" % day


def days_another_way(first, second):
    """The days from the first day to the second, counted one day at a time
    on the calendar written out by hand; negative when the second day is the
    earlier one. The datetime module plays no part."""
    start, end = parts(first), parts(second)
    if start > end:
        return -days_another_way(second, first)
    count = 0
    while start != end:
        start = next_day(*start)
        count += 1
    return count


def label_another_way(opened, escalated, today, window):
    """The label made from the days of the window written out one by one, as
    text: no difference of two days is taken. A day as text in this form sorts
    in order of time, so the window has closed when its last day sorts before
    the day of the snapshot."""
    day = parts(opened)
    days = []
    for _ in range(window):
        days.append(text(day))
        day = next_day(*day)
    if days[-1] >= today:
        return None
    return 1 if escalated in days else 0


def later(day, days):
    """The day that lies `days` days after `day`, as text."""
    return (date.fromisoformat(day) + timedelta(days=days)).isoformat()


def history(seed=RUN["seed"]):
    """The seeded tickets, in the order they were opened. Every ticket draws
    four numbers from rng.random(): the product, whether it is escalated,
    after how many days, and how late the record of that is entered."""
    rng = random.Random(seed)
    tickets = []
    for offset in range(RUN["days"]):
        opened = later(RUN["start"], offset)
        for _ in range(RUN["per_day"]):
            draws = [rng.random(), rng.random(), rng.random(), rng.random()]
            new = opened >= RUN["launch"] and draws[0] < RUN["new_share"]
            escalates = draws[1] < (RUN["new_rate"] if new else RUN["rate"])
            delay = int(-RUN["mean_delay"] * math.log(1.0 - draws[2]))
            lag = int(draws[3] * (RUN["longest_lag"] + 1))
            tickets.append({"opened": opened, "escalated": later(opened, delay) if escalates else None, "delay": delay if escalates else None, "new": new, "lag": lag})
    return tickets


def on_file(ticket, today, lagged=False):
    """The escalation of a ticket as a snapshot on `today` holds it: a
    snapshot holds every day before its own. With lagged, the record is
    entered `lag` days after the escalation itself."""
    day = ticket["escalated"]
    if day is None:
        return None
    seen = later(day, ticket["lag"]) if lagged else day
    return day if seen < today else None


def share(labels):
    """How many labels are a yes, how many were given, and the share of yes
    among those in percent to one place; None when no label was given."""
    given = [answer for answer in labels if answer is not None]
    return [sum(given), len(given), round(100.0 * sum(given) / len(given), 1) if given else None]
