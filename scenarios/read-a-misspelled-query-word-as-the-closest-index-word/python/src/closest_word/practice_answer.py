"""Answer to the practice variation: when the two closest words of the
index are equally close to a word that was typed, closest gives both,
and the search asks. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
import difflib
import sys

PAGES = {
    "P1": "export your orders to a file",
    "P2": "report a problem with an order",
    "P3": "change the card for a payment",
    "P4": "track the delivery of an order",
}
SEARCHES = ["erport orders", "ordr delivry", "delivery opera"]
BAR = 0.8


def index_of(pages):
    """For each word the names of the pages that have it."""
    index = {}
    for name, text in pages.items():
        for word in text.split():
            index.setdefault(word, set()).add(name)
    return index


def found(index, words):
    """The pages that have every one of the words, in order. A word that
    the index does not have is on no page."""
    pages = None
    for word in words:
        on = index.get(word, set())
        if pages is None:
            pages = on
        else:
            pages = pages & on
    if pages is None:
        return []
    return sorted(pages)


def how_close(word, other):
    """How alike two words are, from 0 to 1, as difflib counts it. The
    words are given the same way round as get_close_matches compares
    them."""
    return difflib.SequenceMatcher(None, other, word).ratio()


# --- answer begins ---
def closest(word, index, bar=BAR):
    """A list with the closest word of the index; with both of the two
    closest, in the order of the alphabet, when they are equally close;
    and an empty list when no word is close enough."""
    close = difflib.get_close_matches(word, list(index), n=2, cutoff=bar)
    if len(close) == 2 and how_close(word, close[0]) == how_close(word, close[1]):
        return sorted(close)
    return close[:1]
# --- answer ends ---


def read(index, query, bar=BAR):
    """The words of a search as the index reads them, and a note for
    every word that the index does not have."""
    words = []
    notes = []
    for word in query.split():
        if word in index:
            words.append(word)
            continue
        close = closest(word, index, bar)
        if len(close) == 1:
            words.append(close[0])
            notes.append(f"{word} read as {close[0]}")
        else:
            words.append(word)
            if close:
                notes.append(f"{word} could be {' or '.join(close)}")
            else:
                notes.append(f"{word} has no close word")
    return words, notes


if __name__ == "__main__":
    index = index_of(PAGES)
    tie = closest("erport", index)
    if len(tie) == 1:
        other = "export"
        if tie[0] == "export":
            other = "report"
        print(f"NOT OK: erport was read as {tie[0]}, and {other} is as close; "
              "when two words are equally close, the search does not choose")
        sys.exit(1)
    if not tie:
        print("NOT OK: erport has two close words, and the search found none; "
              "both are given, so that the search can ask")
        sys.exit(1)
    if tie != ["export", "report"]:
        print(f"NOT OK: erport could be {' or '.join(tie)}; "
              "the two words come in the order of the alphabet: export, report")
        sys.exit(1)
    if closest("ordr", index) != ["order"]:
        print("NOT OK: ordr was not read as order; orders is close too, but not as close, "
              "and only words that are equally close stop the search")
        sys.exit(1)
    if closest("opera", index) != []:
        print(f"NOT OK: opera was given {closest('opera', index)}; no word of the index is "
              f"as close as the bar of {BAR:.2f}, and the bar stays where it is")
        sys.exit(1)

    print(f"{len(PAGES)} pages; the search asks when two words of the index "
          "are equally close to a word that it does not have")
    for query in SEARCHES:
        words, notes = read(index, query)
        pages = found(index, words)
        told = "no page"
        if pages:
            told = " ".join(pages)
        print(f"  {query:<16}{told:<9}{', '.join(notes)}")
    print("OK")
