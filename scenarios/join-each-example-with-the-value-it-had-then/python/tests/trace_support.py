"""The trace that the animation must replay, derived from the lesson files:
every ticket with the tier it gets as shipped and with the rule, the two
tables of escalations by tier, the tickets that had another tier then, and
what both versions of the practice variation say for its tickets."""
from as_of import practice_answer, starter
from as_of.solution import HISTORY, TICKETS, as_shipped, by_the_rule, counted


def named(tier):
    """A tier as a word, with a word for a tier that is not known."""
    return "not known" if tier is None else tier


def derive_trace():
    shipped, ruled = as_shipped(TICKETS), by_the_rule(TICKETS)
    rows = []
    for (ticket, customer, day, escalated), one, two in zip(TICKETS, shipped, ruled):
        rows.append({"ticket": ticket, "customer": customer, "day": day, "escalated": escalated, "shipped": named(one[1]), "rule": named(two[1])})

    def table(joined):
        return {named(tier): numbers for tier, numbers in counted(joined).items()}

    def practice(module):
        told = [[ticket, customer, day, named(module.in_force(module.HISTORY[customer], day)), named(module.on_record(module.HISTORY[customer], day))] for ticket, customer, day in module.TICKETS]
        return {"rows": told, "other": [row[0] for row in told if row[3] != row[4]]}

    return {"customers": list(HISTORY), "rows": rows, "shipped": table(shipped), "rule": table(ruled),
            "other": [row["ticket"] for row in rows if row["shipped"] != row["rule"]], "unknown": [row["ticket"] for row in rows if row["rule"] == "not known"],
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
