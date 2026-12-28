"""Move the spans when you clean the text.

Orbit trains a model to find the order number, the name and the address
in a ticket. People marked them in thousands of tickets. Each mark is a
span: where a piece of the text starts and where it ends, counted in
characters. Then a cleaning step was added to the pipeline, which makes
one space of every run of blanks. The text got shorter and the spans
stayed where they were, so most of them now mark other characters. No
line failed, because a slice of a string never fails.

The rule: clean the text one character at a time and write down, for
each character that is kept, the place that it had. A span moves by
counting the kept characters before its start, and before its end.

Run alone: python solution.py
"""
import bisect

TEXT = "Order A-5512 is late.  Send it to Ana Ruiz,\n    12 Mill Lane.\n\nThank you"
SPANS = [(6, 12, "order"), (34, 42, "name"), (48, 60, "address")]


def cleaned(text):
    """The text with one space for every run of blanks and none at its
    ends, and for each character of it the place that the character had
    in the text as it came."""
    letters = []
    kept = []
    for place, letter in enumerate(text):
        if letter.isspace():
            if letters and letters[-1] != " ":
                letters.append(" ")
                kept.append(place)
            continue
        letters.append(letter)
        kept.append(place)
    if letters and letters[-1] == " ":
        letters.pop()
        kept.pop()
    return "".join(letters), kept


def moved(span, kept):
    """A span of the text as it came, as a span of the cleaned text: as
    many kept characters come before its start, and before its end."""
    start, end, label = span
    return bisect.bisect_left(kept, start), bisect.bisect_left(kept, end), label


def marked(text, span):
    """The piece of a text that a span marks."""
    start, end, label = span
    return text[start:end]


if __name__ == "__main__":
    shipped = " ".join(TEXT.split())
    clean, kept = cleaned(TEXT)
    print(f"{len(TEXT)} characters as they came, {len(clean)} after cleaning, "
          f"and {len(SPANS)} spans")
    print()
    print(f"{'':<9}{'marked':<16}{'as shipped':<16}with the rule")
    right = 0
    for span in SPANS:
        was = marked(TEXT, span)
        now = marked(clean, moved(span, kept))
        right += marked(shipped, span) == was
        print(f"{span[2]:<9}{was!r:<16}{marked(shipped, span)!r:<16}{now!r}")
    print()
    print(f"as shipped {right} of {len(SPANS)} spans still marks its text, and no line failed")
    print(f"with the rule the name at {SPANS[1][:2]} is now at {moved(SPANS[1], kept)[:2]}, "
          f"and the address at {SPANS[2][:2]} at {moved(SPANS[2], kept)[:2]}")

    assert clean == shipped and len(kept) == len(clean), "the same text, and a place for each"
    for span in SPANS:
        assert marked(clean, moved(span, kept)) == marked(TEXT, span), "every span moved"
    assert marked(shipped, SPANS[1]) == "na Ruiz,", "what the old places mark"
    assert moved((0, len(TEXT), "all"), kept) == (0, len(clean), "all"), "the whole text"
    assert moved((44, 48, "gap"), kept)[:2] == (43, 43), "blanks alone leave nothing"
    assert cleaned("  a \t b\n") == ("a b", [2, 3, 6]), "the ends, and a run"
    print("OK")
