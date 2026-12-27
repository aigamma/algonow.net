"""The trace that the animation must replay, derived from the lesson files:
the report, where every request of the burst goes as shipped, the two
replicas drawn for each request and where it goes by the rule, the loads
after the burst both ways, and what both versions of the practice
variation do with the same draws."""
import random

from two_choices import practice_answer, starter
from two_choices.solution import BURST, REPORT, SEED, as_shipped, by_the_rule, loads


def draws(count):
    """The first numbers that the seeded generator of the lesson gives."""
    rng = random.Random(SEED)
    return [rng.random() for _ in range(count)]


def derive_trace():
    shipped = as_shipped(REPORT, BURST)
    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED))

    def practice(module):
        pairs, went = module.by_the_rule(module.REPORT, module.BURST, random.Random(module.SEED))
        held = module.loads(module.REPORT, went)
        return {"sends": went, "loads": held, "busiest": max(held.values())}

    return {"report": REPORT, "burst": BURST, "shipped": {"sends": shipped, "loads": loads(REPORT, shipped), "busiest": max(loads(REPORT, shipped).values())},
            "rule": {"drawn": [list(pair) for pair in drawn], "sends": sends, "loads": loads(REPORT, sends), "busiest": max(loads(REPORT, sends).values())},
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
