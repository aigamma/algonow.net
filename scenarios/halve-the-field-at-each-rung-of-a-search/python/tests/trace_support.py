"""The trace that the animation must replay, derived from the lesson files:
for each trial its losses and the epoch after which each search stops it;
the winner, the epochs paid for and the rungs as shipped and with the rule;
what running every trial to the end gives; then the rungs of the practice
variation with its answer. And, for the port of the functions that the
animation runs on, what Python gives for other tables."""
import math

from rung_halving import practice_answer, solution, starter

# Tables made by hand, each for one purpose: one trial, two trials, a field that is not a power of two, trials with
# the same loss, numbers of trials that are not in order, a last epoch that is not a power of two, and a table in
# which the leader after 1 epoch is the worst at the end.
TABLES = [
    {1: [0.5, 0.4, 0.3, 0.2]},
    {1: [0.9, 0.5], 2: [0.8, 0.7]},
    {1: [0.5, 0.5, 0.5], 2: [0.5, 0.4, 0.6], 3: [0.5, 0.6, 0.4]},
    {4: [0.31, 0.3, 0.29, 0.28, 0.27, 0.26], 2: [0.9, 0.2, 0.2, 0.2, 0.2, 0.1], 9: [0.5, 0.5, 0.1, 0.1, 0.1, 0.1], 7: [0.6, 0.4, 0.3, 0.3, 0.2, 0.05], 5: [0.7, 0.6, 0.5, 0.4, 0.3, 0.2]},
    {1: [1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3], 2: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], 3: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6], 4: [0.61, 0.5, 0.45, 0.44, 0.43, 0.42, 0.41, 0.4],
     5: [0.62, 0.61, 0.6, 0.2, 0.2, 0.2, 0.2, 0.2], 6: [0.63, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.95], 7: [0.64, 0.64, 0.64, 0.64, 0.64, 0.64, 0.64, 0.64]},
    {1: [0.3] * 16, 2: [0.4] * 8 + [0.1] * 8, 3: [0.35] * 16, 4: [0.2] * 4 + [0.5] * 12, 5: [0.3] * 16, 6: [0.45] * 15 + [0.01]},
    solution.LOSSES,
]
# For each table the settings to try: the first rung and the last epoch.
SETTINGS = [[(1, 4), (2, 4), (4, 4), (1, 1), (3, 4)], [(1, 2), (2, 2), (1, 1)], [(1, 3), (2, 3), (1, 2), (3, 3)], [(1, 6), (2, 6), (3, 6), (1, 5), (1, 4), (6, 6)],
            [(1, 8), (2, 8), (3, 8), (4, 8), (1, 7), (1, 3), (8, 8)], [(1, 16), (2, 16), (1, 8), (5, 16), (1, 12)], [(1, 8), (2, 8), (4, 8), (8, 8), (1, 4), (3, 8), (1, 6)]]
NAN = float("nan")
# Tables of the practice variation, with losses that are not a number, written None in the fixture.
PRACTICE = [
    starter.LOSSES,
    {1: [0.4, 0.4], 2: [NAN, 0.1], 3: [0.5, NAN]},
    {1: [NAN, NAN, NAN, NAN], 2: [NAN, NAN, NAN, NAN]},
    {3: [0.5, NAN, 0.2, 0.1], 1: [0.6, 0.3, NAN, NAN], 2: [math.inf, 0.2, 0.2, NAN], 4: [0.7, 1e+30, NAN, 0.3], 5: [NAN, NAN, 0.1, 0.05]},
    {1: [0.2, 0.1, 0.3, 0.3], 2: [0.2, 0.1, 0.2, 0.3], 3: [0.3, 0.3, 0.1, 0.1]},
]


def plain(value):
    """A value as the fixture holds it: None for a loss that is not a number, and a text for infinity."""
    if isinstance(value, float) and math.isnan(value):
        return None
    if value == math.inf:
        return "inf"
    return value


def rows(losses):
    """A table as the fixture holds it: the trials in their order, each with its losses."""
    return [[trial, [plain(loss) for loss in row]] for trial, row in losses.items()]


def tried(function, *given, **named):
    """What a function gives, or the name of its error and what it says."""
    try:
        return function(*given, **named)
    except (IndexError, KeyError, TypeError, ValueError) as error:
        return {"error": type(error).__name__, "says": str(error)}


def search(found):
    """The result of a search as the fixture holds it."""
    if isinstance(found, dict):
        return found
    winner, spent, rungs = found
    return {"winner": winner, "spent": spent, "rungs": [[epoch, list(field)] for epoch, field in rungs]}


def derive_trace():
    losses, last = solution.LOSSES, solution.EPOCHS
    shipped, cost_shipped, rungs_shipped = solution.first_epoch(losses)
    winner, cost, rungs = solution.halving(losses)
    was, now = solution.stops(rungs_shipped), solution.stops(rungs)
    order = solution.ranked(losses, list(losses), last)
    trials = [{"trial": trial, "losses": list(row), "shipped": was[trial], "rule": now[trial], "told": [solution.told(was, trial, shipped), solution.told(now, trial, winner)]} for trial, row in losses.items()]
    found = practice_answer.halving(practice_answer.LOSSES)
    lost = [trial for trial, row in practice_answer.LOSSES.items() if any(math.isnan(loss) for loss in row)]
    practice = search(found)
    practice.update({"losses": rows(practice_answer.LOSSES), "lost": lost, "leader": practice_answer.ranked(practice_answer.LOSSES, list(practice_answer.LOSSES), 1)[0], "ends": practice_answer.LOSSES[found[0]][-1]})
    return {"epochs": last, "trials": trials,
            "shipped": dict(search((shipped, cost_shipped, rungs_shipped)), ends=losses[shipped][-1]),
            "rule": dict(search((winner, cost, rungs)), ends=losses[winner][-1]),
            "full": {"winner": order[0], "spent": len(losses) * last, "ends": losses[order[0]][-1], "order": order},
            "practice": practice}


def derive_checking():
    """What Python gives, for the port to be held against: for tables made by hand and several settings the search
    as shipped and with the rule, where each trial stops and what is told of it; for tables with losses that are
    not a number the ranking after every epoch and the search of the practice answer; and what is refused."""
    searched = []
    for losses, settings in zip(TABLES, SETTINGS, strict=True):
        for first, last in settings:
            old, new = solution.first_epoch(losses, last), tried(solution.halving, losses, first, last)
            entry = {"losses": rows(losses), "first": first, "last": last, "shipped": search(old), "rule": search(new), "was": sorted(solution.stops(old[2]).items())}
            if not isinstance(new, dict):
                now = solution.stops(new[2])
                entry["now"] = sorted(now.items())
                entry["told"] = [[trial, solution.told(solution.stops(old[2]), trial, old[0]), solution.told(now, trial, new[0])] for trial in losses]
            entry["ranked"] = [[epoch, solution.ranked(losses, list(losses), epoch)] for epoch in range(1, last + 1)]
            searched.append(entry)
    practice = []
    for losses in PRACTICE:
        last = len(next(iter(losses.values())))
        practice.append({"losses": rows(losses), "last": last, "ranked": [[epoch, practice_answer.ranked(losses, list(losses), epoch)] for epoch in range(1, last + 1)],
                         "values": [[plain(loss), plain(practice_answer.sort_value(loss))] for row in losses.values() for loss in row], "answer": search(practice_answer.halving(losses, 1, last))})
    refused = []
    for losses, first, last in (({1: [0.5, 0.4], 2: [0.6, 0.3]}, 0, 2), ({1: [0.5, 0.4], 2: [0.6, 0.3]}, 3, 2), ({1: [0.5, 0.4], 2: [0.6, 0.3]}, -1, 2), ({1: [0.5, 0.4], 2: [0.6, 0.3]}, 1, 0),
                                ({}, 1, 2), ({}, 2, 2), ({1: [0.5], 2: [0.6, 0.3]}, 1, 2), ({1: [0.5, 0.4], 2: [0.6, 0.3]}, 1, 4), ({1: [], 2: []}, 1, 1)):
        refused.append({"losses": rows(losses), "first": first, "last": last, "shipped": search(tried(solution.first_epoch, losses, last)), "rule": search(tried(solution.halving, losses, first, last))})
    return {"searched": searched, "practice": practice, "refused": refused}
