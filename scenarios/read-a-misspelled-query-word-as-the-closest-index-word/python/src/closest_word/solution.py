"""Read a misspelled query word as the closest index word.

Orbit's help center has a keyword search: a search finds the pages that
have every word of it. The search that shipped looked each word up as it
was typed. A customer who typed "refnud policy" got no page at all, and
so did everyone whose finger slipped once.

The rule: a word that the index does not have is read as the closest
word that the index has, if one is close enough. A word that the index
has is never changed. And a word with no close word stays as it is, so
a search for something that is not there still finds nothing.

Run alone: python solution.py
"""
import difflib

PAGES = {
    "P1": "refund policy for a canceled order",
    "P2": "reset a password from the login page",
    "P3": "privacy policy and your data",
    "P4": "track the delivery of an order",
    "P5": "pay for a delivery with a new card",
}
SEARCHES = ["refnud policy", "pasword reset", "delivery opera"]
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
    """How alike two words are, from 0 to 1, as difflib counts it: twice
    the letters that match, over the letters of both words. The words are
    given the same way round as get_close_matches compares them."""
    return difflib.SequenceMatcher(None, other, word).ratio()


def closest(word, index, bar=BAR):
    """The word of the index that is closest to this one, or None when
    none is at least as close as the bar."""
    close = difflib.get_close_matches(word, list(index), n=1, cutoff=bar)
    if close:
        return close[0]
    return None


def read(index, query, bar=BAR):
    """The words of a search as the index reads them, and a note for
    every word that the index does not have."""
    words = []
    notes = []
    for word in query.split():
        if word in index:
            words.append(word)
            continue
        other = closest(word, index, bar)
        if other is None:
            words.append(word)
            notes.append(f"{word} has no close word")
        else:
            words.append(other)
            notes.append(f"{word} read as {other}")
    return words, notes


def shown(pages):
    """The names of the pages in a row, or the words for none."""
    if not pages:
        return "no page"
    return " ".join(pages)


if __name__ == "__main__":
    index = index_of(PAGES)
    print(f"{len(PAGES)} pages, {len(index)} words in the index, and {len(SEARCHES)} searches; "
          "a search finds the pages that have every word of it")
    print()
    print("as shipped, a word is looked up as it was typed")
    for query in SEARCHES:
        print(f"  {query:<16}{shown(found(index, query.split()))}")
    print("with the rule, a word that the index does not have is read as the closest word in it")
    for query in SEARCHES:
        words, notes = read(index, query)
        print(f"  {query:<16}{shown(found(index, words)):<9}{', '.join(notes)}")
    print(f"  how close: refnud and refund {how_close('refnud', 'refund'):.2f}, "
          f"opera and order {how_close('opera', 'order'):.2f}, and the bar is {BAR:.2f}")
    low = read(index, "delivery opera", 0.6)
    print(f"  with a bar of 0.60, {low[1][0]}, and the search finds {shown(found(index, low[0]))}")

    assert found(index, ["refnud", "policy"]) == [], "as shipped a slip of the finger finds nothing"
    assert read(index, "refnud policy") == (["refund", "policy"], ["refnud read as refund"])
    assert found(index, ["refund", "policy"]) == ["P1"], "the page about refunds"
    assert found(index, ["policy"]) == ["P1", "P3"], "two pages have the word policy"
    assert closest("opera", index) is None and closest("opera", index, 0.6) == "order", "the bar"
    assert read(index, "order policy") == (["order", "policy"], []), "known words are not changed"
    assert how_close("refund", "refund") == 1.0 and how_close("abc", "xyz") == 0.0, "the ends"
    words = ["ape", "apple", "peach", "puppy"]
    assert difflib.get_close_matches("appel", words) == ["apple", "ape"], "from the documentation"
    print("OK")
