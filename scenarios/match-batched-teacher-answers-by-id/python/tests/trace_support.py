"""The trace that the animation must replay, derived from the lesson files:
for each way every call with the tickets that were asked and the lines of
the reply, written down while the real function runs; the labels at the
end; and the same for both versions of the practice variation."""
from by_id import practice_answer, solution, starter


def recorded(module, run):
    """Run `run` with the teacher of `module` wrapped, so that every call is written down as it is made."""
    calls = []
    real = module.teacher

    def wrapped(batch, call, *more):
        lines = real(batch, call, *more)
        calls.append({"asked": [name for name, text in batch], "lines": list(lines)})
        return lines

    module.teacher = wrapped
    try:
        result = run()
    finally:
        module.teacher = real
    return calls, result


def derive_trace():
    tickets = solution.TICKETS
    trace = {"size": solution.SIZE, "labels": list(solution.LABELS), "tickets": [list(ticket) for ticket in tickets], "says": dict(solution.SAYS)}
    calls, (labels, count) = recorded(solution, lambda: solution.as_shipped(tickets))
    trace["shipped"] = {"calls": calls, "labels": dict(labels), "wrong": solution.wrong(labels)}
    calls, (labels, counts, waiting) = recorded(solution, lambda: solution.by_the_rule(tickets))
    trace["ruled"] = {"calls": calls, "labels": dict(labels), "wrong": solution.wrong(labels), "counts": dict(counts), "waiting": [name for name, text in waiting]}
    trace["practice"] = {"tickets": [list(ticket) for ticket in starter.TICKETS], "says": dict(starter.SAYS)}
    for key, module in (("shipped", starter), ("answer", practice_answer)):
        calls, (labels, counts, waiting) = recorded(module, lambda: module.by_the_rule(module.TICKETS))
        trace["practice"][key] = {"calls": calls, "labels": dict(labels), "wrong": module.wrong(labels), "counts": dict(counts), "waiting": [name for name, text in waiting]}
    return trace
