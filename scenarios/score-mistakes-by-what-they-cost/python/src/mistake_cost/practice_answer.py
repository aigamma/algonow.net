"""Answer to the practice variation: the expected cost of a queue counts
every possible mistake with its own cost. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

QUEUES = ["outage", "billing", "question"]

# What a mistake costs, in minutes that somebody waits or loses:
# (the true queue, the queue that the model chose).
COST = {
    ("outage", "billing"): 60,
    ("outage", "question"): 60,
    ("billing", "outage"): 15,
    ("billing", "question"): 10,
    ("question", "outage"): 15,
    ("question", "billing"): 5,
}

# What a model says about six tickets: for each queue, the chance that the
# ticket belongs there.
TICKETS = [
    {"outage": 0.90, "billing": 0.05, "question": 0.05},
    {"outage": 0.30, "billing": 0.10, "question": 0.60},
    {"outage": 0.01, "billing": 0.01, "question": 0.98},
    {"outage": 0.00, "billing": 0.40, "question": 0.60},
    {"outage": 0.10, "billing": 0.80, "question": 0.10},
    {"outage": 0.04, "billing": 0.06, "question": 0.90},
]


def decide(chances, cost):
    """The queue with the lowest expected cost. Of several that cost the
    same, the first in the order of QUEUES."""
    return min(QUEUES, key=lambda queue: expected_cost(chances, cost, queue))


def most_probable(chances):
    """The queue with the highest chance."""
    return max(QUEUES, key=lambda queue: chances[queue])


# --- answer begins ---
def expected_cost(chances, cost, queue):
    """What it costs on average to choose `queue`: for every other queue
    that the ticket may belong to, the chance of that queue times the
    cost of the mistake."""
    total = 0.0
    for true in QUEUES:
        if true != queue:
            total += chances[true] * cost[(true, queue)]
    return total
# --- answer ends ---


if __name__ == "__main__":
    got = decide(TICKETS[1], COST)
    if got != "outage":
        print(f"NOT OK: an outage with a chance of 0.3 is the dear mistake, so the second ticket goes to the outage queue; got {got!r}")
        sys.exit(1)
    got = decide(TICKETS[2], COST)
    if got != "question":
        print(f"NOT OK: a ticket that is a question with a chance of 0.98 stays a question; got {got!r}")
        sys.exit(1)
    got = expected_cost(TICKETS[1], COST, "question")
    if abs(got - 19.0) > 0.000001:
        print(f"NOT OK: to file the second ticket as a question costs 0.3 times 60 and 0.1 times 10 minutes, which is 19.0; got {got!r}")
        sys.exit(1)

    print(f"{len(TICKETS)} tickets with a chance for each queue")
    print(f"\n{'ticket':<8}{'outage':<8}{'billing':<9}{'question':<10}{'most probable':<24}lowest expected cost")
    plain = 0.0
    best = 0.0
    for number, chances in enumerate(TICKETS, start=1):
        likely = most_probable(chances)
        chosen = decide(chances, COST)
        plain += expected_cost(chances, COST, likely)
        best += expected_cost(chances, COST, chosen)
        one = f"{likely}, {expected_cost(chances, COST, likely):.1f} minutes"
        other = f"{chosen}, {expected_cost(chances, COST, chosen):.1f} minutes"
        print(f"{number:<8}{chances['outage']:<8.2f}{chances['billing']:<9.2f}{chances['question']:<10.2f}{one:<24}{other}")
    print(f"{'in all':<35}{f'{plain:.1f} minutes':<24}{best:.1f} minutes")
    print("\nOK")
