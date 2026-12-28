"""Explore: timestamps written in seconds, milliseconds and microseconds, read in the unit that puts them in a window."""
import math, random, collections
from datetime import datetime, timezone

START, END, DAY = 1577836800, 2051222400, 86400
UNITS = (("seconds", 1), ("milliseconds", 1000), ("microseconds", 1000000))

def read(stamp, start=START, end=END):
    fits = []
    for unit, per_second in UNITS:
        seconds = stamp / per_second
        if start <= seconds < end:
            fits.append((seconds, unit))
    if len(fits) != 1:
        raise ValueError(f"no single unit puts {stamp!r} between {start} and {end}")
    return fits[0]

def week(seed, events=20000):
    """A week of events from three sources. On the fifth day the api changes from seconds to milliseconds."""
    rng = random.Random(seed)
    first = 1767225600           # 2026-01-01 00:00 UTC
    made = []
    for number in range(events):
        when = first + rng.random() * 7 * DAY
        source = rng.choices(["api", "web", "export"], [5, 3, 2])[0]
        unit = {"api": "seconds", "web": "milliseconds", "export": "microseconds"}[source]
        if source == "api" and when >= first + 4 * DAY:
            unit = "milliseconds"
        if unit == "seconds":
            stamp = round(when, 3)
        elif unit == "milliseconds":
            stamp = int(when * 1000)
        else:
            stamp = int(when * 1000000)
        fault = rng.random()
        if fault < 0.004:
            stamp = 0                                   # a clock that was never set
        elif fault < 0.006:
            stamp = stamp * 1000                         # multiplied once too often
        elif fault < 0.008 and unit == "seconds":
            stamp = round(when - 20 * 365.25 * DAY, 3)   # a clock twenty years behind
        made.append({"id": number, "source": source, "stamp": stamp, "when": when, "unit": unit, "ok": fault >= 0.008 or (fault >= 0.006 and unit != "seconds")})
    return made

def right_day(event):
    return int(event["when"] // DAY)

if __name__ == "__main__":
    events = week(17201)
    print(collections.Counter(e["source"] for e in events), collections.Counter(e["unit"] for e in events), sum(not e["ok"] for e in events))
    days = set(right_day(e) for e in events)
    print(sorted(days))
    ways = {
        "as seconds": lambda e: e["stamp"],
        "above 1e11 is milliseconds": lambda e: e["stamp"] / 1000 if e["stamp"] > 1e11 else e["stamp"],
        "by source": lambda e: e["stamp"] / {"api": 1, "web": 1000, "export": 1000000}[e["source"]],
        "by digits": lambda e: e["stamp"] / {10: 1, 13: 1000, 16: 1000000}.get(len(str(int(e["stamp"]))), 1),
    }
    for name, way in ways.items():
        right = wrong = report = 0
        for e in events:
            day = int(way(e) // DAY)
            if e["ok"] and day == right_day(e):
                right += 1
            else:
                wrong += 1
                report += day in days
        print(f"{name:<28} right {right:>6}  not right {wrong:>6}  of those filed in a day of the week {report}")
    right = aside = wrong = bad_aside = 0
    for e in events:
        try:
            seconds, unit = read(e["stamp"])
        except ValueError:
            aside += 1
            bad_aside += not e["ok"]
            continue
        if e["ok"] and int(seconds // DAY) == right_day(e):
            right += 1
        else:
            wrong += 1
    print(f"{'the rule':<28} right {right:>6}  set aside {aside} (of them with a fault {bad_aside})  wrong {wrong}")
