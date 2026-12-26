"""Answer to the practice variation: GAP stands between two chunks of the
same document when a place between them is missing. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def with_gaps(listing):
    """The texts of the listing, with GAP between two chunks of the same
    document when a place between them is missing."""
    lines = []
    before = None
    for document, place, text in listing:
        if before is not None and before[0] == document and place > before[1] + 1:
            lines.append(GAP)
        lines.append(text)
        before = (document, place)
    return lines
# --- answer ends ---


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
