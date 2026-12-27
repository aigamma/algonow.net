"""Stop a labeling run before it passes its budget.

Orbit pays a large teacher model to label tickets for a small one. Before
a run, the script that shipped added up the tokens of the tickets, saw
that they cost less than the budget, and began. It never looked at the
money again. But a teacher also writes, and what it writes costs five
times as much a token as what it reads: the run of this file was planned
at under two cents and cost nearly five.

The rule: before every call, set aside the most that the call can cost,
its input and the longest answer that it may write. Stop before the call
that could pass the budget. After a call, add what it really cost.

Run alone: python solution.py
"""

PRICE_IN = 3          # millionths of a dollar for one token that is read
PRICE_OUT = 15        # and for one token that is written
MAX_OUTPUT = 400      # the longest answer that a call may write, in tokens
BUDGET = 20000        # millionths of a dollar: two cents

# name, tokens of input, and the tokens that the teacher will write.
# The last number is not known before the call.
TICKETS = [("t1", 620, 310), ("t2", 480, 180), ("t3", 900, 400), ("t4", 350, 240),
           ("t5", 700, 330), ("t6", 520, 150), ("t7", 810, 390), ("t8", 440, 260)]


def teacher(ticket):
    """A stand-in for the call to the teacher: a label, and the tokens
    that the provider counted and sends back with it."""
    name, tokens_in, tokens_out = ticket
    return f"label of {name}", tokens_in, tokens_out


def cost(tokens_in, tokens_out):
    """What a call costs, in millionths of a dollar."""
    return tokens_in * PRICE_IN + tokens_out * PRICE_OUT


def dollars(amount):
    """Millionths of a dollar as text, with whole numbers only."""
    return f"${amount // 1000000}.{amount % 1000000:06d}"


def as_shipped(tickets, budget):
    """What shipped: one estimate before the run, from the input alone,
    and no look at the money after that. The labels, what was spent, and
    the estimate."""
    estimate = 0
    for name, tokens_in, tokens_out in tickets:
        estimate += tokens_in * PRICE_IN
    if estimate > budget:
        return [], 0, estimate
    labels, spent = [], 0
    for ticket in tickets:
        label, tokens_in, tokens_out = teacher(ticket)
        labels.append(label)
        spent += cost(tokens_in, tokens_out)
    return labels, spent, estimate


def by_the_rule(tickets, budget):
    """The rule: the worst case of a call is set aside before the call,
    and the run stops before the call that could pass the budget. The
    labels, what was spent, and the ticket at which the run stopped."""
    labels, spent = [], 0
    for ticket in tickets:
        worst = cost(ticket[1], MAX_OUTPUT)
        if spent + worst > budget:
            return labels, spent, ticket[0]
        label, tokens_in, tokens_out = teacher(ticket)
        labels.append(label)
        spent += cost(tokens_in, tokens_out)
    return labels, spent, None


if __name__ == "__main__":
    count = len(TICKETS)
    print(f"{count} tickets, a budget of {dollars(BUDGET)}; a million tokens cost "
          f"${PRICE_IN} to read and ${PRICE_OUT} to write")
    print()
    labels, spent, estimate = as_shipped(TICKETS, BUDGET)
    print(f"as shipped: the input alone was estimated at {dollars(estimate)}, so the run began")
    print(f"  {len(labels)} of {count} tickets labeled for {dollars(spent)}: "
          f"{dollars(spent - BUDGET)} over the budget")
    ruled, paid, stopped = by_the_rule(TICKETS, BUDGET)
    print(f"with the rule: {len(ruled)} of {count} tickets labeled for {dollars(paid)}, "
          f"and {dollars(BUDGET - paid)} is left")
    worst = cost(TICKETS[len(ruled)][1], MAX_OUTPUT)
    print(f"  the run stopped before {stopped}, whose call could have cost {dollars(worst)}")

    assert estimate <= BUDGET < spent, "the estimate said yes, and the bill passed the budget"
    assert paid <= BUDGET, "with the rule the budget holds"
    assert len(ruled) == 3 and stopped == "t4", "three tickets, and a stop before the fourth"
    assert paid + worst > BUDGET, "the call that was not made could have passed the budget"
    for name, tokens_in, tokens_out in TICKETS:
        assert cost(tokens_in, tokens_out) <= cost(tokens_in, MAX_OUTPUT), "a worst case holds"
    assert dollars(1234567) == "$1.234567" and dollars(650) == "$0.000650", "money as text"
    print("OK")
