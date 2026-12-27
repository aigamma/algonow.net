"""The trace that the animation must replay, derived from the lesson files:
the totals that are written as shipped and the table they leave, where
the rule stops, the totals of the stream in order, and what both versions
of the practice variation read."""
from sorted_groups import practice_answer, starter
from sorted_groups.solution import STREAM, groups, groups_as_shipped, used


def derive_trace():
    shipped = groups_as_shipped(STREAM)
    table = dict(shipped)
    try:
        groups(STREAM)
        error = ""
    except ValueError as raised:
        error = str(raised)
    ordered = sorted(STREAM)
    ruled = groups(ordered)

    def practice(module):
        stream = module.read(list(module.FIRST), list(module.SECOND))
        try:
            totals, stopped = module.groups(stream), ""
        except ValueError as raised:
            totals, stopped = [], str(raised)
        return {"stream": [list(record) for record in stream], "totals": [list(pair) for pair in totals], "error": stopped}

    return {"stream": [list(record) for record in STREAM], "used": used(STREAM), "shipped": {"written": [list(pair) for pair in shipped], "table": [list(pair) for pair in table.items()], "billed": sum(table.values())},
            "rule": {"error": error, "ordered": [list(record) for record in ordered], "totals": [list(pair) for pair in ruled], "billed": sum(total for customer, total in ruled)},
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
