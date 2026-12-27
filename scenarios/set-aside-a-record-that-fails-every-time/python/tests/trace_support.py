"""The trace that the animation must replay, derived from the lesson files:
for each way every run of the supervisor, with the place where it began,
the place where it ended, and how; the store at the end; and the same for
both versions of the practice variation."""
from set_aside import practice_answer, starter
from set_aside.solution import BLIPS, LIMIT, MOST, TICKETS, as_shipped, by_the_rule, supervise


def side(store, log):
    return {"runs": [[began, ended, how] for began, ended, how in log], "place": store["place"], "rows": list(store["rows"]),
            "tries": dict(store["tries"]), "aside": dict(store["aside"])}


def derive_trace():
    trace = {"limit": LIMIT, "most": MOST, "tickets": [[name, amount] for name, amount in TICKETS]}
    for key, run in (("shipped", as_shipped), ("ruled", by_the_rule)):
        store, log = supervise(run, TICKETS, dict(BLIPS), MOST)
        trace[key] = side(store, log)
    trace["practice"] = {"tickets": [[name, amount] for name, amount in starter.TICKETS], "down": starter.DOWN}
    for key, module in (("shipped", starter), ("answer", practice_answer)):
        store, log = module.supervise(module.run_once, module.TICKETS, {"down": module.DOWN}, module.MOST)
        trace["practice"][key] = side(store, log)
    return trace
