"""Worked example: label the text that the student will see.

Orbit distills a large model into a small classifier of support tickets.
The teacher read each ticket whole. The student reads only the first
twelve words, to be fast. In many tickets the request comes at the end,
after the story, so the label named something that the student never saw.
Its agreement with the teacher stopped rising, and more training did not
help. This file cuts each ticket as the student will see it before the
teacher labels it, and counts the labels that the cut changes: those are
the tickets that no student with this cut can get right by reading.

Input: twelve tickets, inline, and the number of words the student reads.
Output: the label of each ticket from the whole text and from the cut
text, and how many labels depend on words that the student never sees.
Run alone: python solution.py
"""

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
    """The text as the student sees it: its first `limit` words."""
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
    whole = labels_shipped(TICKETS)
    seen = labels_seen(TICKETS, LIMIT)
    moved = changed(TICKETS, LIMIT)
    print(f"{len(TICKETS)} tickets; the student reads the first {LIMIT} words of each")

    print(f"\n{'ticket':<8}{'words':<7}{'from the whole text':<21}{'from the cut text':<19}the student sees")
    for ticket, text in TICKETS:
        words = len(text.split())
        note = "all of it"
        if words > LIMIT:
            note = f"{LIMIT} of {words} words"
        if ticket in moved:
            note = note + ", and not the request"
        print(f"{ticket:<8}{words:<7}{whole[ticket]:<21}{seen[ticket]:<19}{note}")

    print(f"\nas shipped:  {len(moved)} of {len(TICKETS)} labels name something that the student never sees")
    print(f"with the cut: every label can be read from the student's text; {len(moved)} tickets are known to need a longer look")

    assert moved == ["t04", "t06", "t07", "t09", "t11"]
    assert labels_seen(TICKETS, 100) == whole, "with a cut that is longer than every ticket, nothing changes"
    assert seen["t04"] == "question" and whole["t04"] == "cancel"
    print("\nOK")
