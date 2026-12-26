"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a split by time made another way (without the date type), seeded
random tickets, and a simulated history of tickets with a router that looks
phrases up, to measure what a split promises and what the month after
delivers."""
import collections
import os
import random
import shutil
import subprocess
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "time_split"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
HISTORY = {"seed": 5201, "days": 150, "on_hand": 120, "per_day": 100, "burst_share": 0.25, "start": date(2026, 1, 5)}
TOPICS = ["refund", "login", "billing", "export", "shipping", "account"]


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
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


def ids_of(tickets):
    return [ticket["id"] for ticket in tickets]


def numbers(day):
    """A day written as year, month and day with dashes, as three numbers: no date type."""
    year, month, number = day.split("-")
    return int(year), int(month), int(number)


def split_another_way(tickets, cutoff):
    """The split by time made another way: a day is three numbers, and a
    ticket is for training when its three numbers come before those of the
    cutoff. Each side in order of day and id."""
    ordered = sorted(tickets, key=lambda ticket: (numbers(ticket["day"]), ticket["id"]))
    return ([ticket for ticket in ordered if numbers(ticket["day"]) < numbers(cutoff)],
            [ticket for ticket in ordered if numbers(ticket["day"]) >= numbers(cutoff)])


def random_tickets(rng, most=40):
    """Up to `most` tickets on days of two months, several on a day, in no order."""
    count = rng.randint(2, most)
    first = date(2026, 5, 20)
    tickets = [{"id": f"r{number:02d}", "day": (first + timedelta(days=rng.randint(0, 24))).isoformat(), "topic": rng.choice(TOPICS)} for number in range(count)]
    rng.shuffle(tickets)
    return tickets


def day(number):
    """The day `number` days after the start of the simulated history, as text."""
    return (HISTORY["start"] + timedelta(days=number)).isoformat()


def simulated_tickets(seed=HISTORY["seed"], days=HISTORY["days"], per_day=HISTORY["per_day"], burst_share=HISTORY["burst_share"]):
    """Tickets over `days` days, a hundred a day. A ticket has a phrase and a
    topic. Forty phrases are there all the time. The others belong to a
    burst, a new feature or an incident, that lasts three to ten days and is
    never seen again: about one ticket in four. One label in twenty is wrong."""
    rng = random.Random(seed)
    evergreen = [(f"e{number:02d}", rng.choice(TOPICS)) for number in range(40)]
    bursts = []
    tickets = []
    for number in range(days):
        for _ in range(rng.choice([0, 1, 1, 2])):
            bursts.append((f"b{len(bursts):03d}", rng.choice(TOPICS), number, number + rng.randint(3, 10)))
        live = [burst for burst in bursts if burst[2] <= number <= burst[3]]
        for _ in range(per_day):
            if live and rng.random() < burst_share:
                phrase, topic = rng.choice(live)[:2]
            else:
                phrase, topic = rng.choice(evergreen)
            if rng.random() < 0.05:
                topic = rng.choice(TOPICS)
            tickets.append({"id": f"s{len(tickets):05d}", "day": day(number), "phrase": phrase, "topic": topic})
    return tickets


def lookup_router(train):
    """A router that answers with the topic it saw most often for a phrase,
    and with the most common topic of all for a phrase it never saw."""
    by_phrase = collections.defaultdict(collections.Counter)
    overall = collections.Counter()
    for ticket in train:
        by_phrase[ticket["phrase"]][ticket["topic"]] += 1
        overall[ticket["topic"]] += 1
    most = lambda counts: sorted(counts.items(), key=lambda item: (-item[1], item[0]))[0][0]
    table = {phrase: most(counts) for phrase, counts in by_phrase.items()}
    fallback = most(overall)
    return lambda ticket: table.get(ticket["phrase"], fallback)


def right(router, tickets):
    """How many of the tickets the router sends to their topic."""
    return sum(1 for ticket in tickets if router(ticket) == ticket["topic"])


def with_a_new_phrase(train, evaluation):
    """How many evaluation tickets have a phrase that no training ticket has."""
    seen = {ticket["phrase"] for ticket in train}
    return sum(1 for ticket in evaluation if ticket["phrase"] not in seen)
