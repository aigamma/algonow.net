"""Answer to the practice variation: an id with two different labels in
one reply gets no label from that reply, and the ticket is asked again.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

LABELS = ["billing", "login", "refund", "other"]
SIZE = 4          # tickets in one call
ROUNDS = 3        # a ticket is asked at most this many times

TICKETS = [
    ("t01", "I was charged twice this month"), ("t02", "The reset link does not arrive"),
    ("t03", "Please send my money back"), ("t04", "Where can I change the team name"),
    ("t05", "My card was declined at checkout"), ("t06", "I cannot sign in on my phone"),
    ("t07", "The invoice shows the wrong plan"), ("t08", "I want a refund for last year"),
]
# What the stand-in teacher says about each ticket when it is asked alone.
SAYS = {"t01": "billing", "t02": "login", "t03": "refund", "t04": "other",
        "t05": "billing", "t06": "login", "t07": "billing", "t08": "refund"}
TWICE = {0: ("t03", "billing")}      # in call 0 it first writes billing for t03, and then refund


def batches(items, size):
    """The items in lists of `size`, the last one shorter when they do not divide."""
    out = []
    for start in range(0, len(items), size):
        out.append(items[start:start + size])
    return out


def teacher(batch, call):
    """The stand-in teacher: its reply to one call, as lines with ids."""
    lines = []
    for name, text in batch:
        if call in TWICE and TWICE[call][0] == name:
            lines.append(f"{name}: {TWICE[call][1]}")
        lines.append(f"{name}: {SAYS[name]}")
    return lines


# --- answer begins ---
def read(batch, lines):
    """The labels of one reply, by id. An id that comes with two different
    labels gets none: nothing says which one the teacher would stand by."""
    names = []
    for name, text in batch:
        names.append(name)
    found, strays, dropped = {}, 0, []
    for line in lines:
        name, colon, label = line.partition(": ")
        if name not in names or label not in LABELS or name in dropped:
            strays += 1
        elif name not in found:
            found[name] = label
        elif found[name] != label:
            del found[name]
            dropped.append(name)
            strays += 2
        else:
            strays += 1
    return found, strays
# --- answer ends ---


def by_the_rule(tickets):
    """The rule: take every label by its id, and ask again for the tickets
    that got none, at most ROUNDS times. The labels, the counts, and the
    tickets that still have no label."""
    labels = {}
    counts = {"calls": 0, "asked": 0, "strays": 0}
    waiting = list(tickets)
    for _ in range(ROUNDS):
        missing = []
        for batch in batches(waiting, SIZE):
            found, strays = read(batch, teacher(batch, counts["calls"]))
            counts["calls"] += 1
            counts["asked"] += len(batch)
            counts["strays"] += strays
            labels.update(found)
            for ticket in batch:
                if ticket[0] not in found:
                    missing.append(ticket)
        waiting = missing
        if not waiting:
            break
    return labels, counts, waiting


def wrong(labels):
    """How many labels are not what the teacher said about that ticket."""
    count = 0
    for name, label in labels.items():
        if label != SAYS[name]:
            count += 1
    return count


if __name__ == "__main__":
    batch = TICKETS[:SIZE]
    found, strays = read(batch, ["t01: billing", "t02: login", "t02: refund", "t04: other"])
    if found != {"t01": "billing", "t04": "other"}:
        print(f"NOT OK: an id with two different labels gets none; got {found}")
        sys.exit(1)
    found, strays = read(batch, ["t02: login", "t02: refund", "t02: login", "t03: refund"])
    if found != {"t03": "refund"}:
        print(f"NOT OK: a third line does not bring the label back; got {found}")
        sys.exit(1)

    labels, counts, waiting = by_the_rule(TICKETS)
    print(f"{len(labels)} of {len(TICKETS)} tickets have a label, "
          f"and {wrong(labels)} are not what the teacher said")
    print(f"t03 was asked again, and has the label {labels['t03']}")
    print(f"{counts['calls']} calls, {counts['asked'] - len(TICKETS)} ticket asked again")
    print("OK")
