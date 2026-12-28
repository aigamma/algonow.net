"""Count a title match for more than a body match.

Orbit's help search made one text of each page, its title and then its
body, and scored that text with BM25. BM25 holds its length against a
text. So for the query refund policy the page with that very title came
second, behind a short note about orders that mentions refunds: the two
words of the title counted like any other two words of a long page.

The rule: write the title into the text several times, so that a word
of the title counts that many times. A match in the title then counts
for more than a match in the body, and one score still judges the page.

Run alone: python solution.py
"""
import math

PAGES = [
    {"title": "Refund policy",
     "body": "we give your money back within thirty days of the day you paid if the item is unused "
             "and in its box send it to us with the slip from the parcel and we pay the refund to "
             "the card that you paid with items that were made to order and gift cards are not "
             "covered by this policy"},
    {"title": "Order status",
     "body": "a late order can be cancelled for a refund see the refund policy"},
    {"title": "Gift cards", "body": "there is no refund on gift cards"},
    {"title": "Privacy policy",
     "body": "this policy says what we keep about you and for how long we keep your name your "
             "address and your orders and we never sell them"},
    {"title": "Shipping times",
     "body": "a parcel takes two to five days and the tracking link is in the mail that we send"},
    {"title": "Contact us", "body": "write to us or call us on any working day"},
]
QUERY = "refund policy"
WEIGHT = 5


def scores(query, texts, k=1.2, b=0.75):
    """A BM25 score for each text. A word of the query counts for more
    when few texts have it, for less each time it comes again, and for
    less in a text that is longer than the others."""
    lists = []
    total = 0
    for text in texts:
        lists.append(text.lower().split())
        total += len(lists[-1])
    if total == 0:
        return [0.0] * len(lists)
    mean = total / len(lists)
    rare = {}
    for word in query.lower().split():
        having = 0
        for words in lists:
            having += word in words
        rare[word] = math.log(1 + (len(lists) - having + 0.5) / (having + 0.5))
    found = []
    for words in lists:
        score = 0.0
        for word, worth in rare.items():
            count = words.count(word)
            if count:
                score += worth * count * (k + 1) / (count + k * (1 - b + b * len(words) / mean))
        found.append(score)
    return found


def text_of(page, weight=WEIGHT):
    """One text for a page: its title, weight times, and then its body."""
    return " ".join([page["title"]] * weight + [page["body"]])


def scored(query, pages, weight=WEIGHT):
    """The score of each page, with a word of its title counted weight
    times. A weight of 1 is what shipped: the title once."""
    texts = []
    for page in pages:
        texts.append(text_of(page, weight))
    return scores(query, texts)


def matches(query, text):
    """How often the words of the query come in a text, and how many
    words the text has."""
    words = text.lower().split()
    found = 0
    for word in set(query.lower().split()):
        found += words.count(word)
    return found, len(words)


def ranked(pages, values):
    """The titles of the pages, the best score first, and the earlier
    page first of two with the same score."""
    pairs = []
    for place, value in enumerate(values):
        pairs.append((-value, place))
    titles = []
    for value, place in sorted(pairs):
        titles.append(pages[place]["title"])
    return titles


if __name__ == "__main__":
    shipped = scored(QUERY, PAGES, 1)
    counted = scored(QUERY, PAGES)
    print(f"{len(PAGES)} pages and the query: {QUERY}")
    print()
    print(f"{'page':<16}{'as shipped':>16}{'with the rule':>18}")
    for page, old, new in zip(PAGES, shipped, counted):
        few, short = matches(QUERY, text_of(page, 1))
        many, longer = matches(QUERY, text_of(page))
        print(f"{page['title']:<16}{few:>4} of {short:>2}{old:>6.2f}"
              f"{many:>6} of {longer:>2}{new:>6.2f}")
    print()
    print(f"as shipped the first three are: {', '.join(ranked(PAGES, shipped)[:3])}")
    print(f"with the rule they are:         {', '.join(ranked(PAGES, counted)[:3])}")
    light = ranked(PAGES, scored(QUERY, PAGES, 2))
    print(f"with a weight of 2 the first page is still: {light[0]}")

    assert ranked(PAGES, shipped)[0] == "Order status", "as shipped the short note wins"
    assert ranked(PAGES, counted)[0] == "Refund policy", "the rule"
    assert light[0] == "Order status", "a weight of 2 is too light here"
    assert matches(QUERY, text_of(PAGES[0])) == (12, 69), "the title five times"
    assert text_of({"title": "A b", "body": "c"}, 2) == "A b A b c", "the title twice"
    brief = scores("refund", ["refund", "parcel"])[0]
    assert brief > scores("refund", ["refund now", "parcel"])[0], "a longer text scores less"
    assert ranked(PAGES[:2], [1.0, 1.0]) == ["Refund policy", "Order status"], "a tie keeps order"
    assert scores(QUERY, ["contact us", ""]) == [0.0, 0.0], "no word of the query, no score"
    assert scores(QUERY, []) == [], "nothing to read"
    print("OK")
