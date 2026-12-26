"""Worked example: the break-even volume for a distilled student.

Orbit pays a large model for every ticket that it classifies. A proposal
to distill a small student compared two prices: the student costs a
thirtieth of the teacher for each request, so it "pays for itself". The
proposal left out what the project costs once, and the requests that the
student still hands to the teacher. For a feature with forty thousand
requests a month, the saving repays the project in more than five years.
This file works out the saving of one request, the volume at which the
project is repaid, and the months that this takes.

Input: the prices of a teacher and a student for a million tokens, the
tokens of one request, the costs of the project, and three features with
their monthly volume and the share that the student escalates, all inline.
Output: the cost of one request each way, the cost of the project, and
for each feature the saving of a month and the months to break even.
Run alone: python solution.py
"""
import math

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


def months(volume, escalated):
    """The months until the project is repaid at a monthly volume, or
    None when it never is."""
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


if __name__ == "__main__":
    teacher = request_cost(TEACHER)
    student = request_cost(STUDENT)
    labels = EXAMPLES * teacher
    print(f"one request: {TOKENS_IN} tokens in, {TOKENS_OUT} tokens out")
    print(f"a million requests cost {dollars(1000000 * teacher)} with the teacher, and {dollars(1000000 * student)} with the student alone")
    print(f"the project costs {dollars(one_time_cost())} once; {dollars(labels)} of that are the teacher's labels for {EXAMPLES:,} tickets")
    if pays_shipped():
        print("as shipped: the student is cheaper for each request, so it pays for itself")

    print(f"\n{'feature':<16}{'requests a month':<18}{'escalated':<11}{'saved a month':<15}{'repaid after':<21}months")
    for name, volume, escalated in FEATURES:
        saved = dollars(volume * (teacher - blended_cost(escalated)))
        requests = break_even(escalated)
        after = "never"
        time = "none"
        if requests is not None:
            after = f"{math.ceil(requests):,} requests"
            time = f"{months(volume, escalated):.1f}"
        print(f"{name:<16}{volume:<18,}{escalated:<11.0%}{saved:<15}{after:<21}{time}")

    assert pays_shipped() is True
    assert round(1000000 * teacher, 2) == 2280.00 and round(one_time_cost(), 2) == 4886.80
    assert round(months(40000, 0.15), 1) == 65.6 and round(months(2000000, 0.05), 1) == 1.2
    assert break_even(0.97) is None and months(40000, 0.97) is None, "a student that hands 97 in 100 requests to the teacher saves nothing"
    assert break_even(0.0) < break_even(0.15), "the fewer requests are escalated, the sooner the project is repaid"
    print("\nOK")
