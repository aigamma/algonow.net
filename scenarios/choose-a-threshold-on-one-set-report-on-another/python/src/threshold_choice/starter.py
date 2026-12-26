"""Practice: change one behavior of the worked example.

The two kinds of wrong decision do not cost the same. An urgent ticket
that is not flagged waits in the wrong line, which costs five times what a
false alarm costs. As this file is written, the worth of a threshold is the
number of its right decisions, so both kinds count alike. Change worth so
that it is minus the cost of the wrong decisions: MISS for each urgent
ticket that is not flagged, and ALARM for each flagged ticket that is not
urgent.

Hint: a right decision costs nothing. Add up the cost in a loop, and give
back minus the sum, so that the threshold with the highest worth is still
the best one.

Expected: on the first twelve tickets the best threshold is 0.4 and not
0.7, and on the other twelve it costs 2 where 0.7 costs 20.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

MISS = 5            # what an urgent ticket that is not flagged costs
ALARM = 1           # what a flagged ticket that is not urgent costs
CANDIDATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
SPLIT = 12          # the first twelve tickets are for choosing, the rest for the report

TICKETS = [         # (score, urgent)
    (0.72, True), (0.18, False), (0.88, True), (0.33, False), (0.49, False), (0.63, False),
    (0.43, True), (0.93, True), (0.48, False), (0.64, False), (0.37, False), (0.39, False),
    (0.42, False), (0.94, True), (0.22, False), (0.82, True), (0.98, True), (0.58, True),
    (0.62, True), (0.61, True), (0.24, False), (0.47, True), (0.35, False), (0.44, False),
]


def worth(tickets, threshold):
    """Your change goes here. As shipped, the worth of a threshold is the
    number of its right decisions, so that a missed urgent ticket and a
    false alarm count the same."""
    count = 0
    for score, urgent in tickets:
        flagged = score >= threshold
        if flagged == urgent:
            count += 1
    return count


def best_threshold(tickets, candidates):
    """The candidate with the highest worth on these tickets; of two that
    are equally good, the one that was tried first."""
    best = None
    for threshold in candidates:
        if best is None or worth(tickets, threshold) > worth(tickets, best):
            best = threshold
    return best


if __name__ == "__main__":
    got = worth([(0.3, True)], 0.5)
    if got != -MISS:
        print(f"NOT OK: an urgent ticket that is not flagged costs {MISS}, so the worth is {-MISS}; got {got}")
        sys.exit(1)
    got = worth([(0.8, False)], 0.5)
    if got != -ALARM:
        print(f"NOT OK: a flagged ticket that is not urgent costs {ALARM}, so the worth is {-ALARM}; got {got}")
        sys.exit(1)
    got = worth([(0.8, True), (0.2, False)], 0.5)
    if got != 0:
        print(f"NOT OK: two right decisions cost nothing, so the worth is 0; got {got}")
        sys.exit(1)
    got = worth([(0.3, True), (0.8, False), (0.4, True)], 0.5)
    if got != -(2 * MISS + ALARM):
        print(f"NOT OK: the costs are added up: two misses and one false alarm are worth {-(2 * MISS + ALARM)}; got {got}")
        sys.exit(1)

    first = TICKETS[:SPLIT]
    other = TICKETS[SPLIT:]
    chosen = best_threshold(first, CANDIDATES)
    print(f"a miss costs {MISS}, and a false alarm costs {ALARM}")
    print(f"chosen on the first {len(first)} tickets: threshold {chosen}, which costs {-worth(first, chosen)} there")
    print(f"on the other {len(other)} tickets it costs {-worth(other, chosen)}, where the threshold 0.7 costs {-worth(other, 0.7)}")
    print("\nOK")
