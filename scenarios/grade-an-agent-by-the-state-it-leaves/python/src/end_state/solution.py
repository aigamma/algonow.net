"""Grade an agent by the state it leaves.

Orbit's support agent works with tools: it can look an order up, refund
it, cancel it, and send an email. The test for it kept one list of calls
for each task, and a run passed when its calls were that list. A new
version of the agent looks an order up before it changes it. It did the
tasks better, and it failed nearly every test.

The rule: run the calls of a run on a fresh copy of the starting state,
and the reference calls on another fresh copy. The run passes when the
two states are equal. When they are not, say what differs.

Run alone: python solution.py
"""
import copy

TASK = "refund o17 and tell the customer, and cancel o18"

# the world before a run: the status of each order, and the emails sent
START = {
    "orders": {"o17": "paid", "o18": "paid", "o19": "shipped"},
    "emails": set(),
}

# a call is a tuple: the name of a tool, and then what it is called with
REFERENCE = [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o18")]
RUNS = {
    "run 1": [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o18")],
    "run 2": [("lookup", "o17"), ("refund", "o17"), ("email", "o17", "refunded"),
              ("lookup", "o18"), ("cancel", "o18")],
    "run 3": [("cancel", "o18"), ("refund", "o17"), ("email", "o17", "refunded")],
    "run 4": [("refund", "o17"), ("email", "o17", "refunded"), ("cancel", "o19"),
              ("email", "o19", "cancelled")],
    "run 5": [("refund", "o17"), ("cancel", "o18")],
}


def lookup(state, order):
    """Read the status of an order. Changes nothing."""
    return state["orders"].get(order, "no such order")


def refund(state, order):
    """Refund an order that exists."""
    if order in state["orders"]:
        state["orders"][order] = "refunded"


def cancel(state, order):
    """Cancel an order. Only a paid order can be cancelled."""
    if state["orders"].get(order) == "paid":
        state["orders"][order] = "cancelled"


def email(state, order, kind):
    """Send an email about an order."""
    state["emails"].add((order, kind))


# the tools by their names, so that a call can be run from its tuple
TOOLS = {"lookup": lookup, "refund": refund, "cancel": cancel, "email": email}


def replay(start, calls, tools):
    """Run the calls one after another on a fresh copy of the starting
    state, and return the state they leave. The start is not changed."""
    state = copy.deepcopy(start)
    for call in calls:
        name = call[0]
        arguments = call[1:]
        tools[name](state, *arguments)
    return state


def by_steps(calls, reference):
    """What shipped: a run passes when its calls are the reference calls."""
    return calls == reference


def by_state(start, calls, reference, tools):
    """The rule: a run passes when it leaves the state that the reference
    calls leave."""
    return replay(start, calls, tools) == replay(start, reference, tools)


def differences(got, expected):
    """Where the state of a run is not the expected state: a list of
    texts, and an empty list when the orders and the emails are equal.
    Both states come from the same start, so they have the same orders."""
    out = []
    for order in sorted(expected["orders"]):
        have = got["orders"][order]
        want = expected["orders"][order]
        if have != want:
            out.append(f"{order} is {have} where {want} is expected")
    for order, kind in sorted(expected["emails"] - got["emails"]):
        out.append(f"no {kind} email for {order}")
    for order, kind in sorted(got["emails"] - expected["emails"]):
        out.append(f"a {kind} email for {order} that was not asked for")
    return out


if __name__ == "__main__":
    expected = replay(START, REFERENCE, TOOLS)
    print(f"the task: {TASK}")
    print()
    print("run    calls  by its steps  by the state it leaves")
    stepped = 0
    stated = 0
    for name in RUNS:
        calls = RUNS[name]
        first = "fail"
        if by_steps(calls, REFERENCE):
            first = "pass"
            stepped += 1
        second = "fail"
        if by_state(START, calls, REFERENCE, TOOLS):
            second = "pass"
            stated += 1
        print(f"{name}  {len(calls):>5}  {first:<12}  {second}")
        for text in differences(replay(START, calls, TOOLS), expected):
            print(f"           {text}")
    print(f"passed by their steps: {stepped} of {len(RUNS)} runs; "
          f"by the state they leave: {stated} of {len(RUNS)}")

    assert START["orders"]["o17"] == "paid" and START["emails"] == set(), "the start is as it was"
    assert stepped == 1 and stated == 3, "one run passes by its steps, three by their state"
    assert by_state(START, RUNS["run 2"], REFERENCE, TOOLS), "a read changes nothing"
    assert by_state(START, RUNS["run 3"], REFERENCE, TOOLS), "another order, the same state"
    assert not by_steps(RUNS["run 3"], REFERENCE), "and as shipped that run failed"
    assert dict(START)["orders"] is START["orders"], "dict copies the outside only"
    assert replay(START, [("refund", "o99")], TOOLS) == START, "no such order: no change"
    extra = replay(START, REFERENCE + [("email", "o18", "cancelled")], TOOLS)
    assert differences(extra, expected) == ["a cancelled email for o18 that was not asked for"]
    assert differences(expected, expected) == [], "equal states have no difference"
    print("OK")
