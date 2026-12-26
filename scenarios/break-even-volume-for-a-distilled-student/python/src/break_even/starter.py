"""Practice: change one behavior of the worked example.

The worked example pays for the student by the token, like the teacher.
In fact the student will run on a server of its own, which costs sixty
dollars a month whether a request comes or not. That cost comes off the
saving of every month. As this file is written, months does not look at
the hosting. Change it so that the months are the cost of the project
divided by what is left of a month's saving after the hosting, and None
when nothing is left.

Hint: work out the saving of one month first, with the volume, and take
the hosting off it. Ask whether anything is left before dividing.

Expected: with sixty dollars a month for the server, ticket routing is
repaid after 336.4 months and not 65.6, and the spam filter after 1.2
months as before.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

HOSTING = 60.00         # the practice cost: dollars a month for the server of the student

# Dollars for a million tokens: what goes in, and what comes out.
TEACHER = {"in": 3.00, "out": 15.00}
STUDENT = {"in": 0.10, "out": 0.40}

TOKENS_IN = 700         # one request: the ticket and the instructions
TOKENS_OUT = 12         # and the label that comes back

EXAMPLES = 60000        # tickets that the teacher labels for the student to learn from

# What the project costs once, in dollars, beside the teacher's labels.
PROJECT = {"training": 250.00, "evaluation set, labeled by people": 900.00, "engineering, 40 hours": 3600.00}

# Each feature: its name, its requests a month, and the share of them that
# the student is not sure about and hands to the teacher.
FEATURES = [
    ("ticket routing", 40000, 0.15),
    ("spam filter", 2000000, 0.05),
    ("legal review", 40000, 0.97),
]


def request_cost(price):
    """The dollars that one request costs at a price for a million tokens."""
    return (TOKENS_IN * price["in"] + TOKENS_OUT * price["out"]) / 1000000


def blended_cost(escalated):
    """What one request costs with the student: the student answers every
    request, and the teacher answers the share that is escalated as well."""
    return request_cost(STUDENT) + escalated * request_cost(TEACHER)


def one_time_cost():
    """What the project costs once: the teacher's labels, and the rest."""
    total = EXAMPLES * request_cost(TEACHER)
    for item in PROJECT:
        total += PROJECT[item]
    return total


def pays_shipped():
    """What shipped: the student pays for itself when its price for a
    request is lower than the teacher's."""
    return request_cost(STUDENT) < request_cost(TEACHER)


def break_even(escalated):
    """The number of requests after which the project is repaid, or None
    when a request with the student saves nothing."""
    saving = request_cost(TEACHER) - blended_cost(escalated)
    if saving <= 0:
        return None
    return one_time_cost() / saving


def months(volume, escalated, hosting):
    """Your change goes here. As shipped the hosting is not looked at."""
    requests = break_even(escalated)
    if requests is None:
        return None
    return requests / volume


def dollars(amount):
    """An amount for the table: a dollar sign, commas between the
    thousands, two decimals, and the minus sign in front of them."""
    if amount < 0:
        return f"-${-amount:,.2f}"
    return f"${amount:,.2f}"


def rounded(value):
    """A number of months with one decimal for the checks, or None."""
    if value is None:
        return None
    return round(value, 1)


if __name__ == "__main__":
    got = rounded(months(40000, 0.15, 0.0))
    if got != 65.6:
        print(f"NOT OK: without hosting the months are those of the worked example, 65.6; got {got!r}")
        sys.exit(1)
    got = rounded(months(40000, 0.15, 60.0))
    if got != 336.4:
        print(f"NOT OK: sixty dollars come off the saving of every month, which leaves 336.4 months; got {got!r}")
        sys.exit(1)
    got = rounded(months(40000, 0.15, 80.0))
    if got is not None:
        print(f"NOT OK: a server that costs more than a month saves is never repaid, which is None; got {got!r}")
        sys.exit(1)
    got = [rounded(months(40000, 0.97, 0.0)), rounded(months(2000000, 0.05, 60.0))]
    if got != [None, 1.2]:
        print(f"NOT OK: a feature that saves nothing stays None, and a large one hardly notices the server; got {got!r}")
        sys.exit(1)

    teacher = request_cost(TEACHER)
    print(f"the server of the student costs {dollars(HOSTING)} a month, whatever the volume")
    print(f"\n{'feature':<16}{'saved a month':<15}{'after the server':<18}months")
    for name, volume, escalated in FEATURES:
        saved = volume * (teacher - blended_cost(escalated))
        time = months(volume, escalated, HOSTING)
        shown = "none"
        if time is not None:
            shown = f"{time:.1f}"
        print(f"{name:<16}{dollars(saved):<15}{dollars(saved - HOSTING):<18}{shown}")
    print("\nOK")
