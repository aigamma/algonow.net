"""The trace that the animation must replay, derived from the lesson files:
every call as it shipped and every call with the rule, each with the
budget after it, what both came to, and what both versions of the
practice variation do."""
from retry_budget import practice_answer, starter
from retry_budget.solution import ATTEMPTS, BACK, DOWN, MAX_TOKENS, ONCE, REQUESTS, as_shipped, by_the_rule, summed


def derive_trace():
    shipped, ruled = as_shipped(REQUESTS), by_the_rule(REQUESTS)

    def came_to(calls):
        made, answered, outage = summed(calls)
        return {"calls": [list(call) for call in calls], "made": made, "answered": answered, "outage": outage}

    def practice(module):
        calls = module.run(module.REQUESTS)
        return {"calls": [list(call) for call in calls], "answered": [call[0] for call in calls if call[2] == "answered"], "low": min(call[3] for call in calls)}

    rule = came_to(ruled)
    rule["lost"] = [request for request in summed(shipped)[1] if request not in summed(ruled)[1]]
    return {"attempts": ATTEMPTS, "max_tokens": MAX_TOKENS, "back": BACK, "requests": list(REQUESTS), "down": list(DOWN), "once": list(ONCE),
            "shipped": came_to(shipped), "rule": rule,
            "practice": {"requests": list(starter.REQUESTS), "refused": list(starter.REFUSED), "once": list(starter.ONCE), "shipped": practice(starter), "answer": practice(practice_answer)}}
