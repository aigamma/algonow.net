"""The trace that the animation must replay, derived from the lesson files:
for each of the 42 days its name, its count, what each check expects of it,
and whether each check fires; the days on which each check fires; then the
last week of the practice variation with both versions. And, for the port of
the functions that the animation runs on, what Python gives for other counts."""
import datetime
import random

from same_weekday import practice_answer, solution, starter

# Calls made by hand, each for one purpose. For same_weekday: counts, a day and a number of weeks, with too little
# history, with just enough, with an even number of weeks, with a day past the end of the counts, and with no week
# at all. For yesterday: the first day, a later day, and a day past the end. For off: a count, what is expected of
# it, at the limit, under it, with nothing to expect, with nothing counted, and with a count below nothing.
WEEKDAYS = [[list(range(50)), 40, 3], [list(range(50)), 34, 5], [list(range(50)), 35, 5], [list(range(50)), 49, 7], [list(range(50)), 14, 2], [list(range(50)), 13, 2], [[5, 1, 9] * 14, 41, 4], [[7] * 10, 30, 2], [[7] * 10, 16, 2], [[7] * 10, 9, 1],
            [[], 0, 5], [[], 0, 0], [[3, 4], 1, 0], [[10, 20, 30, 40, 50, 60, 70, 80], 7, 1], [[1.5, 2.5] * 8, 14, 2], [list(range(50)), 60, 2], [list(range(50)), -1, 0]]
YESTERDAYS = [[[5, 6, 7], 0], [[5, 6, 7], 1], [[5, 6, 7], 3], [[5, 6, 7], 4], [[], 0], [[5, 6, 7], -2]]
# Texts for the start of the counts: dates written as the lesson writes them, and texts that are no such date.
STARTS = ["2026-01-05", "2024-02-29", "2000-02-29", "2099-12-31", "2026-1-5", "2026-01-5", "2026-02-30", "2023-02-29", "2100-02-29", "2026-13-01", "2026-00-10", "2026-01-00", "0000-01-01", "2026/01/05", "abc", "2026-01-5x", "+026-01-05", ""]
OFFS = [[700, 1000], [699, 1000], [0, 1000], [0, None], [582, 1136], [796, 1136], [795, 1136], [10, 0], [0, 0], [7, 10.5], [7.35, 10.5], [1400, 1000], [1401, 1000], [2000, None], [2062, 1015], [-5, None]]


def tried(function, *given):
    """What a function gives, or the name of its error."""
    try:
        return function(*given)
    except (ValueError, IndexError, TypeError, ZeroDivisionError) as error:
        return {"error": type(error).__name__}


def start_named(text):
    """The first day of counts that start on the day of a text, named as the lesson names a day."""
    date = datetime.date.fromisoformat(text)
    return f"{date.isoformat()} {solution.NAMES[date.weekday()]}"


def derive_trace():
    counts = solution.COUNTS
    old, new = solution.alerts(counts, solution.yesterday), solution.alerts(counts, solution.same_weekday)
    days = [{"day": day, "name": solution.named(day), "count": count, "yesterday": solution.yesterday(counts, day), "usual": solution.same_weekday(counts, day), "shipped": day in old, "rule": day in new} for day, count in enumerate(counts)]
    first = len(starter.COUNTS) - 7
    week = [{"day": day, "name": starter.named(day), "count": starter.COUNTS[day], "usual": starter.same_weekday(starter.COUNTS, day)} for day in range(first, len(starter.COUNTS))]
    return {"start": solution.START, "low": solution.LOW, "weeks": solution.WEEKS, "days": days, "alerts": {"shipped": old, "rule": new},
            "practice": {"high": starter.HIGH, "week": week, "alerts": {"shipped": starter.alerts(starter.COUNTS, starter.same_weekday), "answer": practice_answer.alerts(practice_answer.COUNTS, practice_answer.same_weekday)}}}


def derive_checking():
    """What Python gives, for the port to be held against: same_weekday, yesterday and off for calls made by hand,
    with the name of the error where there is one; both versions of off of the practice variation for the same
    calls; 40 seeded lists of counts with the days on which each check fires; the names of 18 days; and what Python
    makes of 18 texts for the start of the counts, the name of the day or the name of the error."""
    rng = random.Random(1660)
    seeded = []
    for number in range(40):
        size = rng.randint(1, 80)
        counts = [round(rng.choice((300, 1000, 1100)) * rng.uniform(0.3, 2.2)) for _ in range(size)]
        seeded.append([counts, solution.alerts(counts, solution.yesterday), solution.alerts(counts, solution.same_weekday), starter.alerts(counts, starter.same_weekday), practice_answer.alerts(counts, practice_answer.same_weekday),
                       [solution.same_weekday(counts, day) for day in range(size)]])
    return {"weekdays": [[given, tried(solution.same_weekday, *given)] for given in WEEKDAYS], "yesterdays": [[given, tried(solution.yesterday, *given)] for given in YESTERDAYS],
            "offs": [[given, tried(solution.off, *given), tried(starter.off, *given), tried(practice_answer.off, *given)] for given in OFFS], "seeded": seeded,
            "names": [[day, solution.named(day)] for day in (0, 1, 6, 7, 26, 27, 34, 41, 55, 56, 59, 60, 364, 365, 419, 1000, -1, -5)], "starts": [[text, tried(start_named, text)] for text in STARTS]}
