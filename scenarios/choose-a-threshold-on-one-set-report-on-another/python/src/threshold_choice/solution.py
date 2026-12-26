"""Worked example: choose a threshold on one set, and report on another.

Orbit's assistant gives every ticket a score, and a ticket is flagged as
urgent when its score reaches a threshold. The team had 24 labeled tickets,
tried nine thresholds, kept the one with the most right decisions, and
reported its accuracy on those same 24 tickets. The number was the best of
nine tries on the tickets that the tries were made on, so it was too high,
and the next week's tickets showed it. This file splits the tickets before
it looks: it chooses the threshold on one part, and reports its accuracy on
the part that the choice never saw.

Input: 24 tickets, each a score and whether it was urgent, and the nine
thresholds to try. Inline.
Output: the right decisions of every threshold on each part, and what is
reported both ways.
Run alone: python solution.py
"""

CANDIDATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]
SPLIT = 12          # the first twelve tickets are for choosing, the rest for the report

TICKETS = [         # (score, urgent)
    (0.72, True), (0.18, False), (0.88, True), (0.33, False), (0.49, False), (0.63, False),
    (0.43, True), (0.93, True), (0.48, False), (0.64, False), (0.37, False), (0.39, False),
    (0.42, False), (0.94, True), (0.22, False), (0.82, True), (0.98, True), (0.58, True),
    (0.62, True), (0.61, True), (0.24, False), (0.47, True), (0.35, False), (0.44, False),
]


def right(tickets, threshold):
    """How many tickets the threshold decides rightly: flagged when urgent,
    and not flagged when not."""
    count = 0
    for score, urgent in tickets:
        flagged = score >= threshold
        if flagged == urgent:
            count += 1
    return count


def accuracy(tickets, threshold):
    """The share of right decisions."""
    if not tickets:
        raise ValueError("no tickets to decide on")
    return right(tickets, threshold) / len(tickets)


def best_threshold(tickets, candidates):
    """The candidate with the most right decisions on these tickets; of two
    that are equally good, the one that was tried first."""
    best = None
    for threshold in candidates:
        if best is None or right(tickets, threshold) > right(tickets, best):
            best = threshold
    return best


def report_shipped(tickets, candidates):
    """What shipped: the threshold is chosen on all the tickets, and its
    accuracy is reported on the same tickets."""
    threshold = best_threshold(tickets, candidates)
    return threshold, accuracy(tickets, threshold)


def report(choose_on, report_on, candidates):
    """The threshold that is best on one part, its accuracy there, and its
    accuracy on the other part, which the choice never saw."""
    threshold = best_threshold(choose_on, candidates)
    return threshold, accuracy(choose_on, threshold), accuracy(report_on, threshold)


if __name__ == "__main__":
    first = TICKETS[:SPLIT]
    other = TICKETS[SPLIT:]
    urgent = 0
    for score, is_urgent in TICKETS:
        if is_urgent:
            urgent += 1
    print(f"{len(TICKETS)} labeled tickets, {urgent} of them urgent; {len(CANDIDATES)} thresholds to try")

    print(f"\n{'threshold':<11}{'right of all 24':<17}{'right of the first 12':<23}right of the other 12")
    for threshold in CANDIDATES:
        print(f"{threshold:<11}{right(TICKETS, threshold):<17}{right(first, threshold):<23}{right(other, threshold)}")

    shipped_threshold, shipped_accuracy = report_shipped(TICKETS, CANDIDATES)
    threshold, seen, unseen = report(first, other, CANDIDATES)
    print(f"\nas shipped, chosen on all 24 and reported on the same 24: threshold {shipped_threshold}, {shipped_accuracy:.1%}")
    print(f"with the rule, chosen on the first 12:                    threshold {threshold}, {seen:.1%} on those 12")
    print(f"               and reported on the other 12:              threshold {threshold}, {unseen:.1%}")

    assert (shipped_threshold, threshold) == (0.5, 0.7)
    assert seen > unseen, "a threshold looks better on the tickets that it was chosen on"
    assert right(other, threshold) == 8 and right(first, threshold) == 11
    print("\nOK")
