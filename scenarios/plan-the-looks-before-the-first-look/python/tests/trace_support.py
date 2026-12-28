"""The trace that the animation must replay, derived from the lesson files:
how far apart the prompts are at every look, the bound for one look and
for ten, where each of them stops the evaluation, and the bounds and the
result of both versions of the practice variation."""
from planned_looks import practice_answer, starter
from planned_looks.solution import ALARM, LOOKS, apart, better, bound_for, first_beyond


def derive_trace():
    def found(stop):
        return None if stop is None else {"look": stop[0], "tickets": stop[1], "apart": round(stop[2], 6), "better": better(stop[2])}

    def practice(module):
        planned = module.bounds(len(module.LOOKS), module.ALARM)
        return {"bounds": [round(bound, 6) for bound in planned], "found": found(module.first_beyond(module.LOOKS, planned))}

    one, shared = bound_for(1, ALARM), bound_for(len(LOOKS), ALARM)
    return {"alarm": ALARM, "looks": [{"tickets": tickets, "onlyA": only_a, "onlyB": only_b, "apart": round(apart(only_a, only_b), 6)} for tickets, only_a, only_b in LOOKS],
            "one": round(one, 6), "shared": round(shared, 6), "shipped": found(first_beyond(LOOKS, one)), "rule": found(first_beyond(LOOKS, shared)),
            "practice": {"looks": [{"tickets": tickets, "apart": round(starter.apart(only_a, only_b), 6)} for tickets, only_a, only_b in starter.LOOKS], "shipped": practice(starter), "answer": practice(practice_answer)}}
