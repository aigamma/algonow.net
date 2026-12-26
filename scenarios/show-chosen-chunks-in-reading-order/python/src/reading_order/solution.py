"""Worked example: choose chunks by score, and show them in reading order.

Orbit's support assistant answers from chunks of the help pages. For
"how do I move my data to another workspace" it found the right chunks
of the guide, and put them into the prompt best first. The best chunk
was the last step of the guide, so the answer began with it: delete the
data of the old workspace. Some users did that first.

The rule: the score decides which chunks are shown, and the document
decides in which order. The chosen chunks of one document stand in the
order in which they stand in that document, and the document of the
best chunk comes first.

Input: seven chunks, each with its document, its place in the document,
its score for the question, and what it says. All inline.
Output: the four chosen chunks as shipped and by the rule.
Run alone: python solution.py
"""

QUESTION = "how do I move my data to another workspace"
CHUNKS = [
    ("guide", 1, 0.84, "export the data of the old workspace"),
    ("guide", 2, 0.41, "wait for the mail with the export file"),
    ("guide", 3, 0.79, "import the file into the new workspace"),
    ("guide", 4, 0.88, "delete the data of the old workspace"),
    ("faq", 1, 0.35, "a workspace holds up to fifty members"),
    ("faq", 2, 0.80, "moving data does not move the members"),
    ("pricing", 1, 0.22, "a second workspace is free on the team plan"),
]
K = 4               # how many chunks go into the prompt


def by_score(chunks, k):
    """What shipped: the k chunks with the highest score, best first."""
    return sorted(chunks, key=lambda chunk: -chunk[2])[:k]


def in_reading_order(chosen):
    """The same chunks, document by document: the document of the best
    chunk first, and inside a document in the order of the places."""
    first = {}
    for place, chunk in enumerate(chosen):
        document = chunk[0]
        if document not in first:
            first[document] = place
    return sorted(chosen, key=lambda chunk: (first[chunk[0]], chunk[1]))


def places(listing, document):
    """The places of the chunks of one document, in the order of a listing."""
    found = []
    for chunk in listing:
        if chunk[0] == document:
            found.append(chunk[1])
    return found


if __name__ == "__main__":
    shipped = by_score(CHUNKS, K)
    ruled = in_reading_order(shipped)
    print(f"{K} of {len(CHUNKS)} chunks chosen by score for: {QUESTION}\n")
    listings = (("as shipped, best first", shipped), ("by the rule, in reading order", ruled))
    for title, listing in listings:
        print(title)
        for document, place, score, text in listing:
            print(f"  {document:<6}{place:<3}{score:<6.2f}{text}")
        print()

    print(f"as shipped: the steps of the guide are read in the order {places(shipped, 'guide')}")
    print(f"by the rule: the steps of the guide are read in the order {places(ruled, 'guide')}")

    assert sorted(ruled) == sorted(shipped), "the same chunks, and only their order changes"
    assert places(shipped, "guide") == [4, 1, 3], "as shipped the last step comes first"
    assert places(ruled, "guide") == [1, 3, 4], "by the rule the steps stand as in the guide"
    assert ruled[0][0] == shipped[0][0], "the document of the best chunk still comes first"
    assert in_reading_order(ruled) == ruled, "a listing in reading order stays as it is"
    print("\nOK")
