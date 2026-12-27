"""Match the answers of a batched teacher by id, not by position.

Orbit distills a large model into a small one that sorts support tickets.
To save money the labeling script put several tickets into one call and
asked for one line for each. It took the lines in order. One reply was a
line short, and one began with a line that was no answer. Every label
after such a line went to the wrong ticket, and nothing said so.

The rule: every ticket goes into the prompt with its id, and every line
of the reply carries an id. A label is taken by its id, never by its
place in the reply. A ticket whose id is missing from the reply is asked
again, and it is counted.

The teacher in this file is a stand-in: it answers from a table, and it
plays the two faults. A real teacher is not this tidy.

Run alone: python solution.py
"""

LABELS = ["billing", "login", "refund", "other"]
SIZE = 4          # tickets in one call
ROUNDS = 3        # a ticket is asked at most this many times

TICKETS = [
    ("t01", "I was charged twice this month"), ("t02", "The reset link does not arrive"),
    ("t03", "Please send my money back"), ("t04", "Where can I change the team name"),
    ("t05", "My card was declined at checkout"), ("t06", "I cannot sign in on my phone"),
    ("t07", "The invoice shows the wrong plan"), ("t08", "I want a refund for last year"),
    ("t09", "Two factor codes are rejected"), ("t10", "Refund the seat we removed"),
    ("t11", "The refund has not arrived yet"), ("t12", "Do you have a dark mode"),
]
# What the stand-in teacher says about each ticket, and its two faults.
SAYS = {"t01": "billing", "t02": "login", "t03": "refund", "t04": "other",
        "t05": "billing", "t06": "login", "t07": "billing", "t08": "refund",
        "t09": "login", "t10": "refund", "t11": "refund", "t12": "other"}
SKIPS = {1: "t06"}                           # in call 1 it leaves out t06
PREFACE = {2: "Here are the labels:"}        # call 2 begins with a line that is no answer


def batches(items, size):
    """The items in lists of `size`, the last one shorter when they do not divide."""
    out = []
    for start in range(0, len(items), size):
        out.append(items[start:start + size])
    return out


def prompt(batch):
    """What is sent in one call: the task, and every ticket with its id."""
    lines = [f"Label each ticket as one of: {', '.join(LABELS)}.",
             "Answer with one line for each ticket: its id, a colon, and the label."]
    for name, text in batch:
        lines.append(f"{name}: {text}")
    return "\n".join(lines)


def teacher(batch, call, with_ids):
    """The stand-in teacher: its reply to one call, as lines."""
    lines = []
    for name, text in batch:
        if SKIPS.get(call) == name:
            continue
        if with_ids:
            lines.append(f"{name}: {SAYS[name]}")
        else:
            lines.append(SAYS[name])
    if call in PREFACE:
        lines = [PREFACE[call]] + lines
    return lines


def as_shipped(tickets):
    """What shipped: the lines of a reply are taken in order, one for
    each ticket of the call. The labels, and the number of calls."""
    labels, call = {}, 0
    for batch in batches(tickets, SIZE):
        lines = teacher(batch, call, False)
        for (name, text), line in zip(batch, lines):
            labels[name] = line
        call += 1
    return labels, call


def read(batch, lines):
    """The labels of one reply, by id. A line counts when its id is one of
    the call, has no label yet, and its label is one of the labels. The
    labels, and the number of lines that did not count."""
    names = []
    for name, text in batch:
        names.append(name)
    found, strays = {}, 0
    for line in lines:
        name, colon, label = line.partition(": ")
        if name in names and name not in found and label in LABELS:
            found[name] = label
        else:
            strays += 1
    return found, strays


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
            found, strays = read(batch, teacher(batch, counts["calls"], True))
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
    shipped, calls = as_shipped(TICKETS)
    ruled, counts, waiting = by_the_rule(TICKETS)
    print(f"as shipped: {calls} calls, {len(shipped)} of {len(TICKETS)} tickets have a label, "
          f"and {wrong(shipped)} of the {len(shipped)} are not what the teacher said")
    print(f"the rule: {counts['calls']} calls, {len(ruled)} of {len(TICKETS)} tickets have a "
          f"label, and {wrong(ruled)} are not what the teacher said")
    print()
    print("ticket  the teacher said  as shipped            the rule")
    for name, text in TICKETS[SIZE:]:
        print(f"{name:<7} {SAYS[name]:<17} {shipped.get(name, '(no label)'):<21} {ruled[name]}")
    print()
    print(f"the rule asked {counts['asked'] - len(TICKETS)} ticket again, "
          f"and left out {counts['strays']} line that was no answer")
    print()
    print("the prompt of the last call:")
    print(prompt([TICKETS[5]]))

    assert len(shipped) == 11 and "t08" not in shipped, "as shipped one ticket has no label at all"
    assert wrong(shipped) == 5, "as shipped five labels went to the wrong ticket"
    assert shipped["t11"] == SAYS["t11"] and shipped["t10"] != SAYS["t10"], "one is right by luck"
    assert shipped["t09"] not in LABELS, "as shipped a line that is no label was stored as one"
    assert ruled == SAYS and waiting == [], "with the rule every ticket has what the teacher said"
    assert counts == {"calls": 4, "asked": 13, "strays": 1}, "one asked again, one line left out"
    print("OK")
