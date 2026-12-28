"""Explore again, with a window from the launch of the product to the day after the week, and faults that give wrong times."""
import random, collections
DAY = 86400
FIRST = 1767225600            # 2026-01-01 00:00 UTC, the first day of the week
START = 1704067200            # 2024-01-01 00:00 UTC, the launch
END = FIRST + 8 * DAY         # the end of the day after the week
UNITS = (("seconds", 1), ("milliseconds", 1000), ("microseconds", 1000000))
PER = dict(UNITS)

def read(stamp, start=START, end=END):
    fits = []
    for unit, per_second in UNITS:
        seconds = stamp / per_second
        if start <= seconds < end:
            fits.append((seconds, unit))
    if len(fits) != 1:
        raise ValueError(stamp)
    return fits[0]

def week(seed, events=20000, change=4):
    rng = random.Random(seed)
    made = []
    for number in range(events):
        when = FIRST + rng.random() * 7 * DAY
        source = rng.choices(["api", "web", "export"], [5, 3, 2])[0]
        unit = {"api": "seconds", "web": "milliseconds", "export": "microseconds"}[source]
        if source == "api" and change is not None and when >= FIRST + change * DAY:
            unit = "milliseconds"
        fault, clock = rng.random(), when
        kind = "none"
        if fault < 0.004:
            kind, clock = "never set", 0.0
        elif fault < 0.006:
            kind, clock = "twenty years behind", when - 7305 * DAY
        elif fault < 0.007:
            kind, clock = "far ahead", when + 26663 * DAY
        elif fault < 0.009:
            kind, clock = "a month behind", when - 30 * DAY
        stamp = round(clock, 3) if unit == "seconds" else int(clock * PER[unit])
        made.append({"id": number, "source": source, "stamp": stamp, "when": when, "unit": unit, "fault": kind})
    return made

def measure(events):
    days = set(int(e["when"] // DAY) for e in events)
    ways = {
        "as seconds": lambda e: e["stamp"],
        "above 1e11 is milliseconds": lambda e: e["stamp"] / 1000 if e["stamp"] > 1e11 else e["stamp"],
        "by source": lambda e: e["stamp"] / {"api": 1, "web": 1000, "export": 1000000}[e["source"]],
        "by digits": lambda e: e["stamp"] / {10: 1, 13: 1000, 16: 1000000}.get(len(str(int(e["stamp"]))), 1),
    }
    out = {}
    for name, way in ways.items():
        right = wrong = in_week = 0
        for e in events:
            day = int(way(e) // DAY)
            if day == int(e["when"] // DAY):
                right += 1
            else:
                wrong += 1
                in_week += day in days
        out[name] = [right, 0, wrong, in_week]
    right = aside = wrong = in_week = 0
    kinds = collections.Counter()
    for e in events:
        try:
            seconds, unit = read(e["stamp"])
        except ValueError:
            aside += 1
            kinds[e["fault"]] += 1
            continue
        if int(seconds // DAY) == int(e["when"] // DAY):
            right += 1
        else:
            wrong += 1
            in_week += int(seconds // DAY) in days
    out["the rule"] = [right, aside, wrong, in_week]
    return out, kinds

if __name__ == "__main__":
    events = week(17201)
    print(collections.Counter(e["source"] for e in events), collections.Counter(e["unit"] for e in events), collections.Counter(e["fault"] for e in events))
    found, kinds = measure(events)
    for name, row in found.items():
        print(f"{name:<28} right {row[0]:>6}  set aside {row[1]:>4}  filed under a wrong day {row[2]:>6}  of those in a day of the week {row[3]}")
    print("set aside by the rule:", dict(kinds))
    found, kinds = measure(week(17201, change=None))
    print("no change of unit:", {name: row for name, row in found.items()})
