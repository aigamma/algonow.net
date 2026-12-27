"""Practice: change one behavior of the worked example.

The handbook says nothing about the second part of this question, and the
search still finds three chunks for it: the ones that share a word or two.
They take turns like any others, and one of them goes to the model. Change
above so that it keeps only the pairs whose match is at least the floor,
in their order. As the file is written, above keeps every pair.

Expected: taken in turns: refunds-1, refunds-2
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

PARTS = ["How long is the refund window for annual plans", "what is the office dog called"]
ROOM = 3          # how many chunks go to the model
LEAST = 0.35      # the floor: a chunk that matches less is not shown to the model

CHUNKS = {
    "refunds-1": "The refund window for annual plans is 30 days from the day of purchase.",
    "refunds-2": "A refund for annual plans is paid back to the card used for the purchase.",
    "refunds-3": "Monthly plans can be refunded within 7 days.",
    "plans-1": "Annual plans renew on the day of purchase each year.",
    "plans-2": "Plans can be changed from monthly to annual at any time.",
    "exceptions-1": "The support lead approves an exception to any policy.",
    "exceptions-2": "An exception is recorded in the ticket.",
    "team-1": "The support lead is on duty on weekdays.",
}


def words(text):
    """The words of a text as a set: in lower case, without the marks at
    their ends."""
    found = set()
    for word in text.lower().split():
        word = word.strip(".,?!:;")
        if word != "":
            found.add(word)
    return found


def match(query, text):
    """How well a text matches a query: the words that they share, divided
    by the square root of the product of their numbers of words. 0 for no
    word in common, and 1 for the same words."""
    asked = words(query)
    there = words(text)
    if len(asked) == 0 or len(there) == 0:
        return 0.0
    return len(asked & there) / math.sqrt(len(asked) * len(there))


def best_first(pair):
    """A key for sorting (name, match) pairs: the best match first, and
    equal matches in the order of their names."""
    return (-pair[1], pair[0])


def search(query, chunks, k):
    """The k chunks that match a query best, as (name, match) pairs, the
    best first. A chunk without a word in common is left out."""
    found = []
    for name in chunks:
        score = match(query, chunks[name])
        if score > 0:
            found.append((name, score))
    found.sort(key=best_first)
    return found[:k]


def names_of(found):
    """The names of (name, match) pairs, in their order."""
    names = []
    for name, score in found:
        names.append(name)
    return names


def take_turns(lists, k):
    """One name from each list in turn, each list from its front, until k
    are taken or every list is used up. A name that is already taken is
    passed over, and its list gives the next one."""
    taken = []
    places = [0] * len(lists)
    moved = True
    while len(taken) < k and moved:
        moved = False
        for which, names in enumerate(lists):
            while places[which] < len(names) and names[places[which]] in taken:
                places[which] += 1
            if places[which] < len(names) and len(taken) < k:
                taken.append(names[places[which]])
                places[which] += 1
                moved = True
    return taken


def above(found, least):
    """Your change goes here. As shipped: every pair is kept."""
    return found


def by_parts(parts, chunks, k, least):
    """One search for each part, only the matches that reach the floor,
    and turns between the results."""
    lists = []
    for part in parts:
        lists.append(names_of(above(search(part, chunks, k), least)))
    return take_turns(lists, k)


if __name__ == "__main__":
    got = above([("a", 0.5), ("b", 0.2)], 0.35)
    if got != [("a", 0.5)]:
        print(f"NOT OK: a match under the floor is left out: [('a', 0.5)]; got {got}")
        sys.exit(1)
    got = above([("a", 0.35)], 0.35)
    if got != [("a", 0.35)]:
        print(f"NOT OK: a match that is exactly the floor stays: [('a', 0.35)]; got {got}")
        sys.exit(1)
    got = above([("a", 0.9), ("b", 0.1), ("c", 0.6)], 0.35)
    if got != [("a", 0.9), ("c", 0.6)]:
        print(f"NOT OK: every pair is looked at, also after a weak one; got {got}")
        sys.exit(1)
    given = [("a", 0.1), ("b", 0.1), ("c", 0.5)]
    above(given, 0.35)
    if given != [("a", 0.1), ("b", 0.1), ("c", 0.5)]:
        print(f"NOT OK: the list that was handed over stays as it was; it is now {given}")
        sys.exit(1)

    print(f"one question in {len(PARTS)} parts, {len(CHUNKS)} chunks, room for {ROOM}, "
          f"and a floor of {LEAST:.2f}\n")
    for number, part in enumerate(PARTS, start=1):
        print(f"part {number}: {part}")
        found = above(search(part, CHUNKS, ROOM), LEAST)
        for name, score in found:
            print(f"  {score:.3f}  {name}")
        if len(found) == 0:
            print("  nothing reaches the floor")
    print(f"taken in turns: {', '.join(by_parts(PARTS, CHUNKS, ROOM, LEAST))}")
    print("OK")
