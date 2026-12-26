"""Practice: change one behavior of the worked example.

The count showed where the cut hurts: in five tickets the request comes at
the end, after the story. The team keeps the student at twelve words, and
changes which twelve: the first half of them from the start of the
ticket, and the rest from its end. As this file is written, cut takes the
first words only. Change it so that a text that is longer than the limit
gives its first limit // 2 words followed by its last words, limit words
in all, and a shorter text comes back as it is.

Hint: a slice from len(words) - tail takes the last tail words. A slice
from -tail does too, except when tail is 0: then it takes the whole list.

Expected: one label of twelve depends on words that the student never
sees, where the cut at the start left five.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

LIMIT = 12          # the student reads this many words

TICKETS = [
    ("t01", "Please cancel my subscription today, I do not need it any more."),
    ("t02", "I was charged twice in March and would like a refund for the second charge."),
    ("t03", "The app shows an error when I open the settings page on my phone."),
    ("t04", "Hello, I have been a customer for three years and I was always happy, but now please cancel my plan."),
    ("t05", "Where can I find the invoice for my last order?"),
    ("t06", "I moved to another city last month and the new office has its own contract, so I want a refund for April."),
    ("t07", "Since the update on Monday the export button does nothing, and after a while the page shows an error."),
    ("t08", "Can I change the email address on my account?"),
    ("t09", "My colleague told me to write to you about this because she had the same thing last year: cancel the second seat."),
    ("t10", "I want a refund, the product arrived late and the box was open."),
    ("t11", "We like the product and use it every day in the team, but the price went up, so cancel it at the end of the month."),
    ("t12", "The login page shows an error since this morning."),
]

# What the teacher looks for, in this order. A stand-in for the large model: it labels the text that it is given.
SIGNS = [("cancel", "cancel"), ("refund", "refund"), ("error", "bug")]


def teacher(text):
    """The label of a text: the first sign that the text holds, and
    "question" when it holds none."""
    lowered = text.lower()
    for sign, label in SIGNS:
        if sign in lowered:
            return label
    return "question"


def cut(text, limit):
    """Your change goes here. As shipped the student sees the first
    `limit` words of the text."""
    return " ".join(text.split()[:limit])


def labels_shipped(tickets):
    """What shipped: the teacher labels the whole ticket."""
    out = {}
    for ticket, text in tickets:
        out[ticket] = teacher(text)
    return out


def labels_seen(tickets, limit):
    """The teacher labels what the student will see."""
    out = {}
    for ticket, text in tickets:
        out[ticket] = teacher(cut(text, limit))
    return out


def changed(tickets, limit):
    """The tickets whose label depends on words past the cut."""
    whole = labels_shipped(tickets)
    seen = labels_seen(tickets, limit)
    out = []
    for ticket, text in tickets:
        if whole[ticket] != seen[ticket]:
            out.append(ticket)
    return out


if __name__ == "__main__":
    got = cut("a b c d e f g h i j", 4)
    if got != "a b i j":
        print(f"NOT OK: of ten words and a limit of 4, the first two and the last two are kept; got {got!r}")
        sys.exit(1)
    got = cut("a b c", 4)
    if got != "a b c":
        print(f"NOT OK: a text that is not longer than the limit comes back as it is; got {got!r}")
        sys.exit(1)
    got = cut("a b c d e f g", 5)
    if got != "a b e f g":
        print(f"NOT OK: with a limit of 5, two words come from the start and three from the end; got {got!r}")
        sys.exit(1)
    got = cut("a b c", 0)
    if got != "":
        print(f"NOT OK: with a limit of 0 nothing is kept; got {got!r}")
        sys.exit(1)

    moved = changed(TICKETS, LIMIT)
    print(f"{len(TICKETS)} tickets; the student reads {LIMIT // 2} words from the start and {LIMIT - LIMIT // 2} from the end")
    print(f"labels that depend on words the student never sees: {len(moved)}")
    for ticket in moved:
        print(f"  {ticket}  from the whole text {labels_shipped(TICKETS)[ticket]}, from the cut text {labels_seen(TICKETS, LIMIT)[ticket]}")
    print("\nOK")
