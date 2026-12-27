"""The trace that the animation must replay, derived from the lesson files:
the tickets whose two labels differ, what shipped made of the others, the
floor of the rule, the pairs between which the teacher wavers, what the
labels by hand show, and what both versions of the practice variation
count for three askings."""
from ask_twice import practice_answer, starter
from ask_twice.solution import BY_HAND, FIRST, SECOND, differing, hidden, right_as_shipped, wavering, wrong, wrong_at_least


def derive_trace():
    def practice(module):
        askings = [list(module.FIRST), list(module.SECOND), list(module.THIRD)]
        return {"count": module.at_least_wrong(askings), "two": module.at_least_wrong(askings[:2])}

    return {"tickets": len(FIRST), "first": list(FIRST), "second": list(SECOND), "byHand": list(BY_HAND), "differing": differing(FIRST, SECOND),
            "shipped": right_as_shipped(FIRST, SECOND), "floor": wrong_at_least(FIRST, SECOND), "pairs": [[list(pair), count] for pair, count in wavering(FIRST, SECOND)],
            "wrong": {"first": wrong(FIRST, BY_HAND), "second": wrong(SECOND, BY_HAND), "hidden": hidden(FIRST, SECOND, BY_HAND)},
            "practice": {"third": list(starter.THIRD), "shipped": practice(starter), "answer": practice(practice_answer)}}
