"""Answer to the practice variation: cleaned also leaves out the
characters that cannot be seen, and still writes down the place of every
character that it keeps. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
import bisect
import sys

TEXT = ("\ufeffOrder A-55\u200b12 is late.  Send it to \u200b Ana Ruiz,\n"
        "    12 Mil\u00adl Lane.\n\nThank you")
SPANS = [(7, 14, "order"), (38, 46, "name"), (52, 65, "address")]
DROP = "\u200b\u00ad\ufeff"
WANTED = "Order A-5512 is late. Send it to Ana Ruiz, 12 Mill Lane. Thank you"


# --- answer begins ---
def cleaned(text):
    """The text with one space for every run of blanks and none at its
    ends, without the characters of DROP, and for each character of it
    the place that the character had in the text as it came."""
    letters = []
    kept = []
    for place, letter in enumerate(text):
        if letter in DROP:
            continue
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
# --- answer ends ---


def moved(span, kept):
    """A span of the text as it came, as a span of the cleaned text: as
    many kept characters come before its start, and before its end."""
    start, end, label = span
    return bisect.bisect_left(kept, start), bisect.bisect_left(kept, end), label


def marked(text, span):
    """The piece of a text that a span marks."""
    start, end, label = span
    return text[start:end]


def unseen(text):
    """How many characters of a text are in DROP."""
    count = 0
    for letter in text:
        count += letter in DROP
    return count


if __name__ == "__main__":
    clean, kept = cleaned(TEXT)
    if unseen(clean) > 0:
        print(f"NOT OK: the cleaned text still has {unseen(clean)} characters that cannot be seen; "
              f"the order number reads {ascii(marked(clean, moved(SPANS[0], kept)))}")
        sys.exit(1)
    if len(kept) != len(clean):
        print(f"NOT OK: kept has {len(kept)} places for {len(clean)} characters; "
              "every character that is kept has its own place")
        sys.exit(1)
    for place, letter in zip(kept, clean):
        if letter != " " and TEXT[place] != letter:
            print(f"NOT OK: kept gives {letter!r} the place {place}, where the text has "
                  f"{ascii(TEXT[place])}; the places are those of the text as it came")
            sys.exit(1)
    if "  " in clean:
        print("NOT OK: the cleaned text has two spaces in a row; a character that is "
              "left out between two blanks must not keep them apart")
        sys.exit(1)
    if clean != WANTED:
        print(f"NOT OK: the cleaned text is {ascii(clean)}; "
              "only the blanks and the characters of DROP change")
        sys.exit(1)
    print(f"{len(TEXT)} characters as they came, {unseen(TEXT)} of them cannot be seen; "
          f"{len(clean)} after cleaning")
    print(f"the spans mark {marked(clean, moved(SPANS[0], kept))!r}, "
          f"{marked(clean, moved(SPANS[1], kept))!r} and {marked(clean, moved(SPANS[2], kept))!r}")
    print("OK")
