"""Match a word and its plural on both sides of a search.

Orbit's help search splits a question and every page into words and
looks for the page that has the most words of the question. A question
about refunds does not find the page about a refund: the two are other
words. So the search finds a page by a small word like for, or finds
nothing.

The rule: one function cuts a plural ending from a word, and the same
function reads the question and the pages.

Run alone: python solution.py
"""

PAGES = {
    "refunds": "how refunds are paid back to your card",
    "policy": "our policy for a late delivery",
    "invoice": "download an invoice for an order",
    "address": "change the address on your account",
}

QUERIES = [
    ("refund for my cards", "refunds"),
    ("deliveries and policies", "policy"),
    ("invoices for orders", "invoice"),
    ("addresses on accounts", "address"),
]


def plain(text):
    """As shipped: the words of a text, in small letters."""
    return text.lower().split()


def stem(word):
    """A word without its plural ending: policies and policy both give
    policy, refunds and refund both give refund. A short word, and a
    word that ends in ss or us, is left as it is."""
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us")):
        return word[:-1]
    return word


def stemmed(text):
    """The words of a text, in small letters, each without its plural
    ending."""
    words = []
    for word in text.lower().split():
        words.append(stem(word))
    return words


def best(query, pages, words):
    """The page that has the most of the words of a query, and how many
    of them it has: (None, 0) when no page has any. One function, words,
    reads the query and the pages, so the two sides cannot differ."""
    wanted = set(words(query))
    top, most = None, 0
    for name, text in pages.items():
        count = len(wanted & set(words(text)))
        if count > most:
            top, most = name, count
    return top, most


def told(found):
    """What a search found, in words: invoice (1 word)."""
    name, count = found
    if name is None:
        return "nothing"
    return f"{name} ({count} word{'s' if count != 1 else ''})"


if __name__ == "__main__":
    print(f"{'query':<25}{'as shipped':<18}with the rule")
    old, new, most = 0, 0, 0
    for query, wanted in QUERIES:
        before, after = best(query, PAGES, plain), best(query, PAGES, stemmed)
        old += before[0] == wanted
        new += after[0] == wanted
        most = max(most, before[1])
        print(f"{query:<25}{told(before):<18}{told(after)}")
    print()
    print(f"as shipped: the right page for {old} of {len(QUERIES)} queries, by {most} word at most")
    print(f"with the rule: the right page for {new} of {len(QUERIES)} queries")
    print(f"the rule reads '{QUERIES[1][0]}' as: {' '.join(stemmed(QUERIES[1][0]))}")

    assert old == 1 and most == 1 and new == len(QUERIES), "one by a small word, then all four"
    assert best("deliveries and policies", PAGES, plain) == (None, 0), "no page has such a word"
    assert best("refund for my cards", PAGES, plain) == ("policy", 1), "found by the word for"
    assert best("invoices for orders", PAGES, plain) == ("policy", 1), "the first page with for"
    assert best("refund for my cards", PAGES, stemmed) == ("refunds", 2), "refund and card"
    assert stem("policies") == stem("policy") == "policy", "ies and y are one word"
    assert stem("address") == "address" and stem("status") == "status", "no plural ending"
    assert stem("bus") == "bus" and stem("ties") == "tie", "a short word keeps its ie"
    assert stemmed("Late Deliveries") == ["late", "delivery"], "small letters first"
    print("OK")
