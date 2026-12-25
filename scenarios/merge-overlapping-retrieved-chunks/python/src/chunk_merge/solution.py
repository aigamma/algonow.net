"""Worked example: merge retrieved chunks that overlap before building the prompt.

Orbit cuts its documents into windows of 8 words that overlap by 4, so that no
sentence is lost at a boundary. A query often retrieves neighbouring windows
of the same document. What shipped pasted every retrieved window into the
prompt in full, so the overlapping words were sent twice, and with a limited
budget a later hit had to be dropped to make room for the repetition. This
file treats each hit as a span of word positions, merges the spans that
overlap or touch, and cuts the text once.

Input: two short documents and five hits for one query, inline.
Output: the hits, what shipped, the merged passages, and the word counts.
Run alone: python solution.py
"""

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


if __name__ == "__main__":
    print(f"{len(HITS)} hits for one query: document, first word, word after the last, score")
    show(DOCS, HITS)
    sent, different = count_words(HITS)
    print(f"what shipped pasted all {len(HITS)}: {sent} words, {sent - different} of them for the second time")

    merged = merge_spans(HITS)
    words, different_merged = count_words(merged)
    print(f"\nmerged into {len(merged)} passages: {words} words, {words - different_merged} repeated")
    show(DOCS, merged)

    fits = 0
    used = 0
    for doc, start, end, score in HITS:                 # the hits are listed best first
        if used + end - start <= BUDGET:
            used += end - start
            fits += 1
    print(f"\nwith room for {BUDGET} words, what shipped fits {fits} of its {len(HITS)} hits; the merged passages need {words}")

    try:
        merge_spans([("faq", 12, 12, 0.5)])
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert (sent, different, words) == (40, 32, 32), "merging sends every retrieved word once"
    assert merged[0] == ("faq", 0, 16, 0.84), "three windows became one span with the best of their scores"
    assert fits < len(HITS) and words <= BUDGET
    print("\nOK")
