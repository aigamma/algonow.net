"""The trace that the animation must replay, derived from the lesson files:
what every ticket costs and what its call could cost at the most, the run
as it shipped, the run with the rule call by call, and both runs of the
practice variation."""
from spend_cap import practice_answer, starter
from spend_cap.solution import BUDGET, MAX_OUTPUT, PRICE_IN, PRICE_OUT, TICKETS, as_shipped, by_the_rule, cost, teacher


def derive_trace():
    labels, spent, estimate = as_shipped(TICKETS, BUDGET)
    ruled, paid, stopped = by_the_rule(TICKETS, BUDGET)
    rows, running = [], 0
    for ticket in TICKETS:
        label, tokens_in, tokens_out = teacher(ticket)
        rows.append({"name": ticket[0], "input": ticket[1] * PRICE_IN, "cost": cost(tokens_in, tokens_out), "worst": cost(ticket[1], MAX_OUTPUT)})
    steps = []
    for row in rows[:len(ruled)]:
        steps.append({"name": row["name"], "before": running, "set_aside": running + row["worst"], "after": running + row["cost"]})
        running += row["cost"]
    assert running == paid and [f"label of {step['name']}" for step in steps] == ruled, "the steps are the run of the lesson"

    def practice(module):
        got, total, groups = module.run(module.TICKETS, module.BUDGET, module.AT_ONCE)
        return {"labeled": len(got), "spent": total, "groups": groups}

    return {"budget": BUDGET, "prices": [PRICE_IN, PRICE_OUT], "limit": MAX_OUTPUT, "tickets": [list(ticket) for ticket in TICKETS], "rows": rows,
            "shipped": {"estimate": estimate, "labeled": len(labels), "spent": spent},
            "rule": {"labeled": len(ruled), "spent": paid, "stopped": stopped, "steps": steps},
            "practice": {"at_once": starter.AT_ONCE, "shipped": practice(starter), "answer": practice(practice_answer)}}
