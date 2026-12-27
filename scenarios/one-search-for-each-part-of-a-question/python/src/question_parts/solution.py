"""One search for each part of a question.

Orbit's handbook assistant finds the three chunks that match a question
best and hands them to a model. A question with two parts was searched as
one text: the part with more words drew all three chunks to itself, and
the other part was answered from nothing, or from the wrong chunk.

The rule: a question is searched one part at a time. The results take
turns: the best chunk of the first part, the best of the second, and so
on, until the room is full. A chunk that is already taken is passed over,
and its list gives the next one.

Run alone: python solution.py
"""
import math

QUESTION = "How long is the refund window for annual plans, and who approves an exception?"
PARTS = ["How long is the refund window for annual plans", "who approves an exception"]
ANSWERS = ["refunds-1", "exceptions-1"]     # the chunk that answers each part
ROOM = 3                                    # how many chunks go to the model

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


def as_shipped(question, chunks, k):
    """What shipped: one search for the whole question."""
    return names_of(search(question, chunks, k))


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


def by_parts(parts, chunks, k):
    """The rule: one search for each part, and turns between the results."""
    lists = []
    for part in parts:
        lists.append(names_of(search(part, chunks, k)))
    return take_turns(lists, k)


def answered(names, answers):
    """How many of the parts have the chunk that answers them among names."""
    count = 0
    for answer in answers:
        if answer in names:
            count += 1
    return count


if __name__ == "__main__":
    print(f"one question in {len(PARTS)} parts, {len(CHUNKS)} chunks, and room for {ROOM}")
    print()
    print("as shipped: one search for the whole question")
    for name, score in search(QUESTION, CHUNKS, ROOM):
        print(f"  {score:.3f}  {name:<13} {CHUNKS[name]}")

    print()
    print("with the rule: one search for each part, and turns between the results")
    for number, part in enumerate(PARTS, start=1):
        print(f"part {number}: {part}")
        for name, score in search(part, CHUNKS, ROOM):
            print(f"  {score:.3f}  {name}")
    shipped = as_shipped(QUESTION, CHUNKS, ROOM)
    ruled = by_parts(PARTS, CHUNKS, ROOM)
    print(f"taken in turns: {', '.join(ruled)}")

    print()
    print(f"the chunk that answers each part: {' and '.join(ANSWERS)}")
    print(f"as shipped: {answered(shipped, ANSWERS)} of {len(PARTS)} parts "
          f"can be answered from the {ROOM} chunks")
    print(f"with the rule: {answered(ruled, ANSWERS)} of {len(PARTS)} parts "
          f"can be answered from the {ROOM} chunks")

    assert match("a b", "a b") == 1.0 and match("a b", "c d") == 0.0, "a match is from 0 to 1"
    assert shipped == ["refunds-1", "refunds-2", "exceptions-2"], "what one search finds"
    assert ruled == ["refunds-1", "exceptions-1", "refunds-2"], "the parts take turns"
    assert answered(shipped, ANSWERS) == 1 and answered(ruled, ANSWERS) == 2
    assert take_turns([["a", "b"], ["a", "c"]], 3) == ["a", "c", "b"], "a taken name is passed over"
    assert take_turns([["a"], []], 3) == ["a"], "a list that is used up gives its turns away"
    print("OK")
