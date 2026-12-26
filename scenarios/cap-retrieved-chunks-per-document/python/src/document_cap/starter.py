"""Practice: change one behavior of the worked example.

With a cap of one chunk for a document, the four documents of the worked
example fill four of the five places in the context, and one place stays
empty. Change top_capped so that places which the cap leaves free are
filled with the best of the chunks that were passed over.

Hint: keep the chunks that are passed over in a second list, in the order
in which they come. After the loop, add as many of them as there are
places left, and put the result in order of score again.

Expected: with a cap of 1 the context holds five chunks, the fifth of them
handbook#13; with a cap of 2 nothing changes.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

K = 5                   # the chunks that fit in the context
ANSWERS = ["refund-policy#2", "billing-faq#4"]

SCORED = [
    {"id": "handbook#12", "document": "handbook", "score": 0.82},
    {"id": "handbook#13", "document": "handbook", "score": 0.80},
    {"id": "handbook#07", "document": "handbook", "score": 0.79},
    {"id": "refund-policy#2", "document": "refund-policy", "score": 0.77},
    {"id": "handbook#14", "document": "handbook", "score": 0.76},
    {"id": "handbook#03", "document": "handbook", "score": 0.74},
    {"id": "billing-faq#4", "document": "billing-faq", "score": 0.73},
    {"id": "handbook#21", "document": "handbook", "score": 0.71},
    {"id": "release-notes#5", "document": "release-notes", "score": 0.66},
    {"id": "refund-policy#1", "document": "refund-policy", "score": 0.64},
    {"id": "handbook#02", "document": "handbook", "score": 0.61},
    {"id": "billing-faq#1", "document": "billing-faq", "score": 0.58},
]


def by_score(scored):
    """The chunks from the best score down; of two equal scores, by id."""
    return sorted(scored, key=lambda chunk: (-chunk["score"], chunk["id"]))


def top_capped_shipped(scored, k, cap):
    """The worked example: places that the cap leaves free stay empty."""
    chosen = []
    taken = {}
    for chunk in by_score(scored):
        if len(chosen) == k:
            break
        document = chunk["document"]
        if taken.get(document, 0) >= cap:
            continue
        taken[document] = taken.get(document, 0) + 1
        chosen.append(chunk)
    return chosen


def top_capped(scored, k, cap):
    """Your change goes here. As shipped, places that the cap leaves free stay empty."""
    chosen = []
    taken = {}
    for chunk in by_score(scored):
        if len(chosen) == k:
            break
        document = chunk["document"]
        if taken.get(document, 0) >= cap:
            continue
        taken[document] = taken.get(document, 0) + 1
        chosen.append(chunk)
    return chosen


def ids(chunks):
    """The ids of some chunks as text, with spaces between."""
    words = []
    for chunk in chunks:
        words.append(chunk["id"])
    return " ".join(words)


if __name__ == "__main__":
    got = top_capped(SCORED, K, 1)
    if len(got) != K:
        print(f"NOT OK: with at most 1 chunk from a document the four documents fill 4 of the {K} places, and the best chunk that was passed over takes the fifth; got {len(got)} chunks")
        sys.exit(1)
    if ids(got) != "handbook#12 handbook#13 refund-policy#2 billing-faq#4 release-notes#5":
        print(f"NOT OK: the place that is left goes to handbook#13, the best chunk that was passed over, and the five stand in order of score; got {ids(got)}")
        sys.exit(1)
    if ids(top_capped(SCORED, K, 2)) != ids(top_capped_shipped(SCORED, K, 2)):
        print(f"NOT OK: with at most 2 from a document no place is left free, so nothing is filled in; got {ids(top_capped(SCORED, K, 2))}")
        sys.exit(1)

    strict = top_capped_shipped(SCORED, K, 1)
    print(f"at most 1 chunk from a document: the cap alone fills {len(strict)} of the {K} places")
    for chunk in got:
        note = ""
        if chunk not in strict:
            note = "  filled in"
        elif chunk["id"] in ANSWERS:
            note = "  answers"
        print(f"  {chunk['id']:<17}{chunk['score']:.2f}{note}")
    print(f"\nat most 2 from a document: the cap fills all {len(top_capped(SCORED, K, 2))} places, and nothing is filled in")
    print("\nOK")
