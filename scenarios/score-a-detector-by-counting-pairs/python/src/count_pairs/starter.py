"""Practice: change one behavior of the worked example.

Orbit's tickets come in two queues, and each queue has its own list,
which is worked from the top. So a score is only ever compared with the
scores of the same queue. As the file is written, ordered counts every
pair of an urgent ticket and one that is not, also when the two are in
different queues. The tickets of the billing queue score higher as a
group, and more of them are urgent. So the pairs across the queues are
nearly all in the right order, and they say nothing about either list.
Change ordered so that it counts only pairs of two tickets from the same
queue.

Expected: within a queue: 8.0 of 12 pairs in the right order, 0.67
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# name, queue, urgent or not, score
TICKETS = [
    ("t01", "billing", True, 0.80), ("t02", "billing", True, 0.70),
    ("t03", "billing", True, 0.90), ("t04", "billing", False, 0.85),
    ("t05", "billing", False, 0.75), ("t06", "support", True, 0.30),
    ("t07", "support", False, 0.35), ("t08", "support", False, 0.25),
    ("t09", "support", False, 0.20), ("t10", "support", False, 0.15),
    ("t11", "support", False, 0.10), ("t12", "support", False, 0.05),
]


def ordered(tickets):
    """Your change goes here. As shipped: every pair of an urgent ticket
    and one that is not, whatever their queues. The pairs in the right
    order, a tie as half, and the number of pairs."""
    high, low = [], []
    for name, queue, urgent, score in tickets:
        if urgent:
            high.append((queue, score))
        else:
            low.append((queue, score))
    wins, count = 0.0, 0
    for queue, one in high:
        for other_queue, other in low:
            count += 1
            if one > other:
                wins += 1.0
            elif one == other:
                wins += 0.5
    return wins, count


if __name__ == "__main__":
    got = ordered(TICKETS)
    if got != (8.0, 12):
        print(f"NOT OK: only pairs inside a queue count; got {got[0]} of {got[1]} pairs")
        sys.exit(1)
    got = ordered([("a", "x", True, 0.5), ("b", "x", False, 0.5), ("c", "y", False, 0.5)])
    if got != (0.5, 1):
        print(f"NOT OK: a tie inside a queue is half a pair; got {got[0]} of {got[1]} pairs")
        sys.exit(1)

    one_queue = []
    for name, queue, urgent, score in TICKETS:
        one_queue.append((name, "all", urgent, score))
    wins, count = ordered(one_queue)
    print(f"every pair: {wins} of {count} in the right order, {wins / count:.2f}")
    wins, count = ordered(TICKETS)
    print(f"within a queue: {wins} of {count} pairs in the right order, {wins / count:.2f}")
    print("OK")
