"""Worked example: name a chunk by its content, not by its position.

Orbit's retrieval evaluation names the right chunk for each question by
its id, and the id was the name of the document and the place of the chunk
in it. Then one sentence was added near the top of the handbook. Every
chunk below it moved down one place, and four of five gold ids pointed at
another text. The evaluation reported that retrieval had collapsed, and
nothing in retrieval had changed. This file makes the id from the document
and a hash of the chunk's own text, so that a chunk keeps its id wherever
it moves, and a text that was changed is noticed.

Input: the chunks of one document before and after an edit, and five
questions, each with the place of its gold chunk before the edit. Inline.
Output: for each question, what its gold id points at after the edit, both
ways.
Run alone: python solution.py
"""
import hashlib

DOCUMENT = "handbook"

BEFORE = [
    "Orders ship in two working days.",
    "Track a parcel on the account page.",
    "Returns are accepted for 30 days.",
    "Refunds go to the card that was used.",
    "Gift cards cannot be returned.",
    "Support answers in one working day.",
]

AFTER = [
    "Orders ship in two working days.",
    "Orders after 3 pm ship the next day.",        # new
    "Track a parcel on the account page.",
    "Returns are accepted for 60 days.",           # 30 became 60
    "Refunds go to the card that was used.",
    "Gift cards cannot be returned.",
    "Support answers in one working day.",
]

GOLD = [        # (question, place of its gold chunk in BEFORE)
    ("How fast do orders ship?", 0),
    ("Where can I track my parcel?", 1),
    ("How long can I return an item?", 2),
    ("Where does my refund go?", 3),
    ("Can I return a gift card?", 4),
]


def id_shipped(document, place, text):
    """What shipped: the document and the place of the chunk in it."""
    return f"{document}#{place}"


def id_by_content(document, place, text):
    """The document and the start of a hash of the chunk's own text. The
    place plays no part. The text is hashed with single spaces, so that a
    new line break in the source does not make a new id."""
    words = " ".join(text.split())
    digest = hashlib.sha256(words.encode("utf-8")).hexdigest()
    return f"{document}-{digest[:12]}"


def index(document, chunks, make_id):
    """A dictionary from the id of each chunk to its text."""
    by_id = {}
    for place, text in enumerate(chunks):
        by_id[make_id(document, place, text)] = text
    return by_id


def check(gold_id, text, new_index):
    """What a gold id points at after the edit: the same text, another
    text, or nothing."""
    if gold_id not in new_index:
        return "gone"
    if new_index[gold_id] == text:
        return "same text"
    return "another text"


def review(document, before, after, gold, make_id):
    """For each question, the id of its gold chunk and what that id points
    at after the edit."""
    new_index = index(document, after, make_id)
    rows = []
    for question, place in gold:
        gold_id = make_id(document, place, before[place])
        rows.append((gold_id, check(gold_id, before[place], new_index)))
    return rows


def count(rows, status):
    """How many rows have this status."""
    total = 0
    for gold_id, found in rows:
        if found == status:
            total += 1
    return total


if __name__ == "__main__":
    shipped = review(DOCUMENT, BEFORE, AFTER, GOLD, id_shipped)
    content = review(DOCUMENT, BEFORE, AFTER, GOLD, id_by_content)
    print(f"{len(BEFORE)} chunks before the edit, {len(AFTER)} after it; {len(GOLD)} questions, each with a gold chunk")

    print()
    for number, (question, place) in enumerate(GOLD, start=1):
        print(f"q{number}  {question:<32}{BEFORE[place]}")

    print(f"\n{'':<4}{'as shipped':<13}{'now points at':<16}{'by content':<24}now points at")
    for number in range(len(GOLD)):
        print(f"q{number + 1:<3}{shipped[number][0]:<13}{shipped[number][1]:<16}{content[number][0]:<24}{content[number][1]}")

    print()
    for name, rows in (("as shipped", shipped), ("by content", content)):
        print(f"{name}: {count(rows, 'same text')} same text, {count(rows, 'another text')} another text, {count(rows, 'gone')} gone")

    assert count(shipped, "another text") == 4, "four gold ids point at another text, and nothing says so"
    assert count(content, "another text") == 0 and count(content, "gone") == 1
    assert id_by_content("handbook", 0, "Gift cards\ncannot  be returned.") == content[4][0], "the place and the spaces play no part"
    print("\nOK")
