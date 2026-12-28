"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded years of daily counts with days that lose records. The lesson
files do not import this module, and they run without it."""
import functools
import pathlib
import random
import statistics
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "same_weekday"
FIXTURES = HERE.parent / "fixtures"

# The seeded years. A year is 420 days of counts that start on a Monday; the first 56 days are history, and the 364
# days after them are judged. A plain day has the count of its weekday, 1,150 on a Monday down to 950 on a Friday,
# 380 on a Saturday and 300 on a Sunday, grown by 0.08 in 100 a day and moved by noise of about 7 in 100. Eight
# weekdays of a year are holidays with 45 in 100 of their tickets, which is no fault of the pipeline. And 24 days of
# a year lose between 40 and 65 in 100 of their records: those are the incidents that a check is there to catch.
# Ten years are judged, each with its own seed, which makes 3,640 days, 240 incidents and 80 holidays.
#
# The counts are made up; the numbers show what each way of choosing what to expect does when the counts have the
# shape of a week.
RUN = {"seed": 16601, "years": 10, "days": 420, "first": 56, "growth": 0.0008, "noise": 0.07, "holidays": 8, "incidents": 24}
BASE = (1150, 1080, 1040, 1010, 950, 380, 300)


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
def year(seed, noise=RUN["noise"], growth=RUN["growth"], incidents=RUN["incidents"], repeats=0, doubles=0):
    """One seeded year: the count of each day, and what kind of day it is: plain, holiday, incident, or double for a
    day whose file was loaded twice. With repeats, so many incidents come back on the same weekday for three weeks."""
    rng = random.Random(seed)
    first, days = RUN["first"], RUN["days"]
    off = set(rng.sample([day for day in range(first, days) if day % 7 < 5], RUN["holidays"]))
    lost = set(rng.sample([day for day in range(first, days) if day not in off], incidents))
    for _ in range(repeats):
        start = rng.choice([day for day in range(first, days - 21) if day not in off])
        lost |= {start, start + 7, start + 14}
    lost -= off
    twice = set(rng.sample([day for day in range(first, days) if day not in off and day not in lost], doubles))
    counts, kinds = [], []
    for day in range(days):
        value = BASE[day % 7] * (1 + growth) ** day * rng.lognormvariate(0, noise)
        kind = "plain"
        if day in off:
            value, kind = value * 0.45, "holiday"
        if day in lost:
            value, kind = value * rng.uniform(0.35, 0.60), "incident"
        if day in twice:
            value, kind = value * 2, "double"
        counts.append(round(value))
        kinds.append(kind)
    return tuple(counts), tuple(kinds)


def mean_of_week(counts, day):
    """What to expect of a day: the mean of the seven days before it."""
    return statistics.mean(counts[day - 7:day])


def mean_of_weekdays(counts, day, weeks=5):
    """What to expect of a day: the mean of the last days that have its weekday."""
    return statistics.mean(counts[day - 7 * weeks:day:7])


def largest_of_weekdays(counts, day, weeks=5):
    """What to expect of a day: the largest count of the last days that have its weekday."""
    return max(counts[day - 7 * weeks:day:7])


def judged(module, expect, **world):
    """Ten years judged with the off of a lesson file and one way of choosing what to expect: how many incidents the
    check catches, how many plain days it flags, how many holidays, and how many days that were loaded twice."""
    found = {"incident": 0, "plain": 0, "holiday": 0, "double": 0}
    for number in range(RUN["years"]):
        counts, kinds = year(RUN["seed"] + number, **world)
        for day in range(RUN["first"], RUN["days"]):
            if module.off(counts[day], expect(counts, day)):
                found[kinds[day]] += 1
    return [found["incident"], found["plain"], found["holiday"], found["double"]]


@functools.lru_cache(maxsize=None)
def measured(**world):
    """Every way of choosing what to expect, on the ten years of one world."""
    from same_weekday import solution
    weekdays = solution.same_weekday
    out = {"days": RUN["years"] * (RUN["days"] - RUN["first"])}
    for kind in ("incident", "holiday", "plain", "double"):
        out[kind] = sum(year(RUN["seed"] + number, **world)[1][RUN["first"]:].count(kind) for number in range(RUN["years"]))
    out["shipped"] = judged(solution, solution.yesterday, **world)
    out["rule"] = judged(solution, weekdays, **world)
    out["mean of week"] = judged(solution, mean_of_week, **world)
    out["last week"] = judged(solution, lambda counts, day: weekdays(counts, day, 1), **world)
    out["mean of weekdays"] = judged(solution, mean_of_weekdays, **world)
    out["largest of weekdays"] = judged(solution, largest_of_weekdays, **world)
    for weeks in (3, 4, 8):
        out[("weeks", weeks)] = judged(solution, lambda counts, day: weekdays(counts, day, weeks), **world)
    out["clean history"] = judged_clean(solution, **world)
    return out


def judged_clean(module, drop=None, **world):
    """Ten years judged with a history that leaves out the days that were flagged: what to expect of a day is the
    median of the last five days of its weekday on which the check did not fire. With drop, every count from that
    day on is 60 in 100 of what it was, for good, and only the plain days after the drop are counted."""
    found = {"incident": 0, "plain": 0, "holiday": 0, "double": 0}
    for number in range(RUN["years"]):
        counts, kinds = year(RUN["seed"] + number, **world)
        if drop is not None:
            counts = [count if day < drop else round(count * 0.6) for day, count in enumerate(counts)]
        flagged = set()
        for day in range(RUN["days"]):
            past = [earlier for earlier in range(day - 7, -1, -7) if earlier not in flagged][:5]
            if len(past) == 5 and module.off(counts[day], statistics.median(counts[earlier] for earlier in past)):
                flagged.add(day)
                if day >= (RUN["first"] if drop is None else drop):
                    found[kinds[day]] += 1
    return [found["incident"], found["plain"], found["holiday"], found["double"]]


@functools.lru_cache(maxsize=None)
def lasting_drop(drop=200):
    """Ten years in which every count from one day on is 60 in 100 of what it was, for good: how many plain days
    after the drop the rule flags, and how many a history without the flagged days flags."""
    from same_weekday import solution
    flagged = 0
    for number in range(RUN["years"]):
        counts, kinds = year(RUN["seed"] + number)
        counts = [count if day < drop else round(count * 0.6) for day, count in enumerate(counts)]
        flagged += sum(1 for day in solution.alerts(counts, solution.same_weekday) if day >= drop and kinds[day] == "plain")
    return {"plain days after the drop": sum(year(RUN["seed"] + number)[1][drop:].count("plain") for number in range(RUN["years"])), "rule": flagged, "clean history": judged_clean(solution, drop=drop)[1]}


@functools.lru_cache(maxsize=None)
def practice_measured():
    """Ten years with ten days a year whose file was loaded twice, judged with both versions of the practice
    variation, each with what the worked example expects of a day."""
    from same_weekday import practice_answer, starter
    return {"double": sum(year(RUN["seed"] + number, doubles=10)[1].count("double") for number in range(RUN["years"])), "shipped": judged(starter, starter.same_weekday, doubles=10), "answer": judged(practice_answer, practice_answer.same_weekday, doubles=10)}
