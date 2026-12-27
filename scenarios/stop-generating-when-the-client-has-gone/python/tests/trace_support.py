"""The trace of the animation, derived from the real functions. The tests
pin it, and make_fixtures writes it to expected-trace.json."""
from unittest import mock

from gone_client import practice_answer, solution, starter
from gone_client.solution import EVERY, REQUESTS, as_shipped, by_the_rule, unread

# The calls of the practice variation that the picture shows: the callers of one answer of 200 tokens.
SHARED = [[30, None], [30, 100], [30]]


def looks_of(length, leaves_after):
    """The moments at which the rule looks at the connection, written down while the real function runs."""
    with mock.patch.object(solution, "connected", wraps=solution.connected) as asked:
        solution.by_the_rule(length, leaves_after, EVERY)
    return [call.args[1] for call in asked.call_args_list]


def derive_trace():
    """Everything the animation shows: for every request the length of
    its answer, when its client leaves, the tokens made and unread each
    way, the looks of the rule, and when the one slot takes it up each
    way; the totals; and three calls of the practice variation."""
    rows, shipped_start, ruled_start = [], 0, 0
    for name, length, leaves_after in REQUESTS:
        shipped, ruled = as_shipped(length, leaves_after), by_the_rule(length, leaves_after, EVERY)
        rows.append({"name": name, "length": length, "leaves": leaves_after, "shipped": shipped, "ruled": ruled, "shippedUnread": unread(shipped, leaves_after), "ruledUnread": unread(ruled, leaves_after),
                     "looks": looks_of(length, leaves_after), "shippedStart": shipped_start, "ruledStart": ruled_start})
        shipped_start += shipped
        ruled_start += ruled
    return {"every": EVERY, "requests": rows, "made": {"shipped": shipped_start, "ruled": ruled_start}, "unread": {"shipped": sum(row["shippedUnread"] for row in rows), "ruled": sum(row["ruledUnread"] for row in rows)},
            "lastStart": {"shipped": rows[-1]["shippedStart"], "ruled": rows[-1]["ruledStart"]},
            "practice": {"length": 200, "calls": [{"callers": callers, "first": starter.by_the_rule(200, callers, EVERY), "all": practice_answer.by_the_rule(200, callers, EVERY)} for callers in SHARED]}}
