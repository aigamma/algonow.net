"""Answer to the practice variation: merge_spans_bridging also merges two
spans of one document when at most max_gap words lie between them. Everything
outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def merge_spans_bridging(hits, max_gap):
    """Like merge_spans, but two spans of one document are also merged when
    at most max_gap words lie between them."""
    if max_gap < 0:
        raise ValueError("max_gap must not be negative")
    merged = []
    for doc, start, end, score in sorted(hits):
        if start >= end:
            raise ValueError(f"a span from {start} to {end} holds no words")
        if merged and merged[-1][0] == doc and start <= merged[-1][2] + max_gap:     # the one comparison that changed
            last = merged[-1]
            merged[-1] = (doc, last[1], max(last[2], end), max(last[3], score))
        else:
            merged.append((doc, start, end, score))
    return sorted(merged, key=lambda span: (-span[3], span[0], span[1]))
# --- answer ends ---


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
