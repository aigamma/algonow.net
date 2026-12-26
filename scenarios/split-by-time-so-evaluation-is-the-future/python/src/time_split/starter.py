"""Practice: change one behavior of the worked example.

The worked example was told the day on which evaluation starts. Find that
day from a share instead. Write cutoff_for: about `share` of the tickets,
the oldest ones, are for training, and evaluation starts on the day of the
first ticket after them. A day is never cut in two, so training may get a
few tickets fewer than the share says.

Hint: sort the tickets by day and id, as split_by_time does. The ticket at
the place round(len(tickets) * share) is the first one after the training
part: return its day, as the text the tickets have. When that place is 0 or
past the last ticket, one side would be empty: raise ValueError.

Expected: with a share of 0.75, evaluation starts on 2026-04-09.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys
from datetime import date

SHARE = 0.75            # the part of the tickets that goes to training, about

RUN = [
    {"id": "p01", "day": "2026-04-06"},
    {"id": "p02", "day": "2026-04-06"},
    {"id": "p03", "day": "2026-04-06"},
    {"id": "p04", "day": "2026-04-07"},
    {"id": "p05", "day": "2026-04-07"},
    {"id": "p06", "day": "2026-04-07"},
    {"id": "p07", "day": "2026-04-08"},
    {"id": "p08", "day": "2026-04-08"},
    {"id": "p09", "day": "2026-04-09"},
    {"id": "p10", "day": "2026-04-09"},
    {"id": "p11", "day": "2026-04-10"},
    {"id": "p12", "day": "2026-04-10"},
]


def day_of(ticket):
    """The day of a ticket as a date, which compares in order of time."""
    return date.fromisoformat(ticket["day"])


def split_by_time(tickets, cutoff):
    """Returns (train, evaluation), each in order of time: the tickets from
    before the day `cutoff`, and the tickets of that day and later."""
    first = date.fromisoformat(cutoff)
    train = []
    evaluation = []
    for ticket in sorted(tickets, key=lambda each: (day_of(each), each["id"])):
        if day_of(ticket) < first:
            train.append(ticket)
        else:
            evaluation.append(ticket)
    if not train or not evaluation:
        raise ValueError(f"a cutoff of {cutoff} leaves {len(train)} tickets for training and {len(evaluation)} for evaluation")
    return train, evaluation


def ids(tickets):
    """The ids of some tickets as text, with spaces between."""
    names = []
    for ticket in tickets:
        names.append(ticket["id"])
    return " ".join(names)


def cutoff_for(tickets, share):
    """Your change goes here. As shipped the day of the first ticket in the list comes back."""
    return tickets[0]["day"]


if __name__ == "__main__":
    cutoff = cutoff_for(RUN, SHARE)
    if cutoff != "2026-04-09":
        print(f"NOT OK: three quarters of 12 tickets are 9, and the ticket after them, p10, is of 2026-04-09: evaluation starts on that day, as text; got: {cutoff!r}")
        sys.exit(1)
    half = cutoff_for(RUN, 0.5)
    if half != "2026-04-08":
        print(f"NOT OK: with a share of 0.5, six tickets are for training and the ticket after them, p07, is of 2026-04-08; got: {half!r}")
        sys.exit(1)
    backwards = cutoff_for(list(reversed(RUN)), SHARE)
    if backwards != "2026-04-09":
        print(f"NOT OK: the order of the list must not matter: with the same tickets newest first, evaluation still starts on 2026-04-09; got: {backwards!r}")
        sys.exit(1)
    for share in (1.0, 0.0):
        try:
            answer = cutoff_for(RUN, share)
        except ValueError:
            continue
        except IndexError:
            answer = "an IndexError"
        print(f"NOT OK: a share of {share} leaves one side with no ticket, so there is no day to return: raise ValueError; got: {answer!r}")
        sys.exit(1)

    train, evaluation = split_by_time(RUN, cutoff)
    print(f"evaluation starts on {cutoff}")
    print(f"  train       {ids(train)}")
    print(f"  evaluation  {ids(evaluation)}")
    print(f"a share of {SHARE} of {len(RUN)} tickets is {round(len(RUN) * SHARE)}, and training has {len(train)}: a day is never cut in two")
    print(f"with a share of 0.5, evaluation starts on {half}")
    print("\nOK")
