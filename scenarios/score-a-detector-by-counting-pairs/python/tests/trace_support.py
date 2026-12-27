"""The trace that the animation must replay, derived from the lesson files:
for each version what the threshold gets right and which tickets it flags,
every pair of an urgent ticket and one that is not with what it counts, the
totals, the best threshold, and the order of the tickets; and the two counts
of the practice variation."""
from count_pairs import practice_answer, starter
from count_pairs.solution import THRESHOLD, TICKETS, auc, best_threshold, ordered, right_at, scored, strip


def derive_trace():
    trace = {"threshold": THRESHOLD, "tickets": [list(ticket) for ticket in TICKETS], "versions": {}}
    for name, column in (("A", 2), ("B", 3)):
        pairs = scored(TICKETS, column)
        grid = []
        for ticket in TICKETS:
            if ticket[1]:
                grid.append([1.0 if ticket[column] > other[column] else (0.5 if ticket[column] == other[column] else 0.0) for other in TICKETS if not other[1]])
        wins, count = ordered(pairs)
        assert sum(sum(row) for row in grid) == wins and sum(len(row) for row in grid) == count, "the grid is the count of the lesson, pair by pair"
        threshold, right = best_threshold(pairs)
        trace["versions"][name] = {"right": right_at(pairs, THRESHOLD), "flagged": [ticket[0] for ticket in TICKETS if ticket[column] >= THRESHOLD], "grid": grid, "wins": wins, "pairs": count,
                                   "auc": round(auc(pairs), 6), "best": [threshold, right], "strip": strip(TICKETS, column)}
    trace["practice"] = {"tickets": [list(ticket) for ticket in starter.TICKETS], "every": list(starter.ordered(starter.TICKETS)), "within": list(practice_answer.ordered(practice_answer.TICKETS))}
    return trace
