"""Practice: change one behavior of the worked example.

The chosen chunks of the guide are places 1, 3, and 4. Place 2 was not
chosen, and nothing in the prompt says so: the steps read as if nothing
came between the first and the third. As the file is written, with_gaps
gives the texts of the listing one after another. Change with_gaps so
that it puts GAP between two chunks of the same document when a place
between them is missing.

Hint: keep the document and the place of the chunk before in a name of
its own. After place 1 comes place 2: a later place leaves a gap.

Expected: 1 gap is marked, between places 1 and 3 of the guide.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# the four chosen chunks of the worked example in reading order: document, place, and text
LISTING = [
    ("guide", 1, "export the data of the old workspace"),
    ("guide", 3, "import the file into the new workspace"),
    ("guide", 4, "delete the data of the old workspace"),
    ("faq", 2, "moving data does not move the members"),
]
GAP = "[a part of this document is left out here]"


def with_gaps(listing):
    """Your change goes here. As shipped: the texts of the listing, one
    after another."""
    lines = []
    for document, place, text in listing:
        lines.append(text)
    return lines


if __name__ == "__main__":
    got = with_gaps([("guide", 1, "first"), ("guide", 3, "third")])
    if got != ["first", GAP, "third"]:
        print(f"NOT OK: place 2 is missing between places 1 and 3: GAP stands there; got {got!r}")
        sys.exit(1)
    got = with_gaps([("guide", 3, "third"), ("guide", 4, "fourth")])
    if got != ["third", "fourth"]:
        print(f"NOT OK: place 4 follows place 3, so nothing is missing; got {got!r}")
        sys.exit(1)
    got = with_gaps([("guide", 4, "fourth"), ("faq", 6, "sixth")])
    if got != ["fourth", "sixth"]:
        print(f"NOT OK: another document begins, so nothing is missing there; got {got!r}")
        sys.exit(1)

    lines = with_gaps(LISTING)
    print(f"{len(LISTING)} chunks in reading order, and what is left out between them\n")
    for line in lines:
        print(line)
    print(f"\ngaps marked: {lines.count(GAP)}")
    print("\nOK")
