"""Practice: change one behavior of the worked example.

Orbit now sends up to four calls at once, to finish sooner. As the file
is written, a call joins a group when the money that is already paid,
plus the worst case of that call, stays within the budget. The calls of
the group that are still on their way are not counted, so each of four
calls can be given the same room. Change run so that the worst cases of
the calls that are on their way count as spent, until those calls come
back with what they really cost.

Expected: 3 of 8 tickets labeled for $0.019350, in 2 groups
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

PRICE_IN = 3          # millionths of a dollar for one token that is read
PRICE_OUT = 15        # and for one token that is written
MAX_OUTPUT = 400      # the longest answer that a call may write, in tokens
BUDGET = 20000        # millionths of a dollar: two cents
AT_ONCE = 4           # calls that may be on their way at the same time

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


def run(tickets, budget, at_once):
    """Your change goes here. As shipped: a call joins the group when what
    is paid plus its own worst case stays within the budget. The labels,
    what was spent, and the number of groups that were sent."""
    labels, spent, groups, place = [], 0, 0, 0
    while place < len(tickets):
        group = []
        while place < len(tickets) and len(group) < at_once:
            worst = cost(tickets[place][1], MAX_OUTPUT)
            if spent + worst > budget:
                break
            group.append(tickets[place])
            place += 1
        if not group:
            break
        groups += 1
        for ticket in group:
            label, tokens_in, tokens_out = teacher(ticket)
            labels.append(label)
            spent += cost(tokens_in, tokens_out)
    return labels, spent, groups


if __name__ == "__main__":
    count = len(TICKETS)
    labels, spent, groups = run(TICKETS, BUDGET, AT_ONCE)
    if spent > BUDGET:
        print(f"NOT OK: the run spent {dollars(spent)}, over its budget of {dollars(BUDGET)}")
        sys.exit(1)
    if len(labels) != 3 or groups != 2:
        print(f"NOT OK: three tickets fit the budget, in two groups; {len(labels)} were labeled "
              f"in {groups}")
        sys.exit(1)
    more, paid, sent = run(TICKETS, 2 * BUDGET, AT_ONCE)
    if len(more) != 6 or sent != 2:
        print(f"NOT OK: with twice the budget four calls go out at once; {len(more)} were "
              f"labeled in {sent} groups")
        sys.exit(1)

    print(f"{len(labels)} of {count} tickets labeled for {dollars(spent)}, in {groups} groups")
    print(f"with twice the budget: {len(more)} of {count} tickets labeled for {dollars(paid)}, "
          f"in {sent} groups")
    print("OK")
