"""Practice: change one behavior of the worked example.

Sometimes two retrieved spans of a document do not touch, but only a word or
two lies between them. Pasted separately they read as two fragments with a
hole. Write merge_spans_bridging: it also merges two spans of one document
when at most max_gap words lie between them, so the words in the gap become
part of the passage.

Hint: one comparison changes. The worked function merges when the next span
starts at or before the end of the span being built. Let it merge when the
next span starts at or before that end plus max_gap. With a max_gap of 0 the
function must behave exactly like the worked one.

Expected: with one more hit, faq 18 to 26, and a max_gap of 2, the three faq
spans become one passage from 0 to 36, where the worked function leaves three.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

DOCS = {
    "faq": "To reset your password open the account page and choose security. Enter the code we send "
           "to your phone and pick a new password of at least twelve characters. If no code arrives "
           "wait one minute and ask again. Codes expire after ten minutes.",
    "guide": "Two factor codes are sent by text message only.",
}
# One hit per retrieved window: (document, first word, word after the last, score).
HITS = [
    ("faq", 0, 8, 0.84),
    ("faq", 4, 12, 0.79),
    ("faq", 28, 36, 0.72),
    ("faq", 8, 16, 0.66),
    ("guide", 0, 8, 0.58),
]
BUDGET = 32             # how many words of retrieved text the prompt has room for


def merge_spans(hits):
    """Merge hits of one document that overlap or touch. Returns one
    (document, first word, word after the last, best score) per merged span,
    the best score first."""
    merged = []
    for doc, start, end, score in sorted(hits):         # by document, then by first word
        if start >= end:
            raise ValueError(f"a span from {start} to {end} holds no words")
        if merged and merged[-1][0] == doc and start <= merged[-1][2]:
            last = merged[-1]                           # overlaps or touches the span being built
            merged[-1] = (doc, last[1], max(last[2], end), max(last[3], score))
        else:
            merged.append((doc, start, end, score))
    return sorted(merged, key=lambda span: (-span[3], span[0], span[1]))


def passage(docs, span):
    """The words of one span, as text."""
    doc, start, end, score = span
    return " ".join(docs[doc].split()[start:end])


def show(docs, spans):
    for span in spans:
        doc, start, end, score = span
        print(f"  {doc:<6}{start:>3}{end:>4}  {score:.2f}  {passage(docs, span)}")


def count_words(spans):
    """How many words the spans hold in all, and how many different ones."""
    total = 0
    positions = set()
    for doc, start, end, score in spans:
        total += end - start
        for index in range(start, end):
            positions.add((doc, index))
    return total, len(positions)


def merge_spans_bridging(hits, max_gap):
    """Your change goes here: also merge two spans of one document when at
    most max_gap words lie between them."""
    return merge_spans(hits)


if __name__ == "__main__":
    hits = HITS + [("faq", 18, 26, 0.61)]
    bridged = merge_spans_bridging(hits, 2)
    if bridged != [("faq", 0, 36, 0.84), ("guide", 0, 8, 0.58)]:
        print(f"NOT OK: with a max_gap of 2 expected faq 0 to 36 and guide 0 to 8; got {len(bridged)} spans")
        print("Merge when the next span starts at or before the end of the span being built plus max_gap.")
        sys.exit(1)
    if merge_spans_bridging(hits, 0) != merge_spans(hits) or len(merge_spans_bridging(hits, 1)) != 4:
        print("NOT OK: a max_gap of 0 is the worked function, and a gap of 2 words is not bridged by a max_gap of 1")
        sys.exit(1)

    print("one more hit: faq 18 to 26")
    plain = merge_spans(hits)
    print(f"merged as before: {len(plain)} passages, {count_words(plain)[0]} words")
    show(DOCS, plain)
    print(f"bridging gaps of up to 2 words: {len(bridged)} passages, {count_words(bridged)[0]} words")
    show(DOCS, bridged)

    assert count_words(bridged)[0] - count_words(plain)[0] == 4, "the price is the 4 words that lay in the two gaps"
    print("\nOK")
