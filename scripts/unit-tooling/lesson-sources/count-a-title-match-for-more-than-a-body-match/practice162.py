"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/count-a-title-match-for-more-than-a-body-match/python/src/title_weight')

top = '''import math
import sys

PAGES = [
    {"title": "Refund policy", "tags": "returns money",
     "body": "we give your money back within thirty days of the day you paid if the item is unused "
             "and in its box send it to us with the slip from the parcel and we pay the refund to "
             "the card that you paid with items that were made to order and gift cards are not "
             "covered by this policy"},
    {"title": "Order status", "tags": "orders",
     "body": "a late order can be cancelled for a refund see the refund policy"},
    {"title": "Gift cards", "body": "there is no refund on gift cards"},
    {"title": "Privacy policy", "tags": "data",
     "body": "this policy says what we keep about you and for how long we keep your name your "
             "address and your orders and we never sell them"},
    {"title": "Shipping times", "tags": "parcel",
     "body": "a parcel takes two to five days and the tracking link is in the mail that we send"},
    {"title": "Contact us", "body": "write to us or call us on any working day"},
    {"title": "Send an item back", "tags": "refund returns",
     "body": "print the label that came with your parcel and take the box to a post office"},
]
QUERY = "refund policy"
WEIGHTS = {"title": 5, "body": 1, "tags": 3}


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


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The help pages now have a third field: tags, a few words that an editor
gave a page, and not every page has them. The weights are a dictionary,
with one weight for each field. As shipped, text_of knows the title and
the body and no other field, so the page about sending an item back,
whose tags have the word refund, scores nothing for the query refund
policy. Change text_of so that it writes every field that has a weight
into the text, as often as the weight says. A page that lacks a field
has no words in it.

Expected:   the page Send an item back is now number 4 of 7
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: text_of writes every field that has
a weight into the text, as often as the weight says.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def text_of(page, weights=WEIGHTS):
    """Your change goes here. As shipped: the title and the body, each
    as often as its weight says, and no other field."""
    return " ".join([page["title"]] * weights["title"] + [page["body"]] * weights["body"])


'''
answer = '''# --- answer begins ---
def text_of(page, weights=WEIGHTS):
    """One text for a page: every field that has a weight, as often as
    the weight says. A page that lacks a field has no words in it."""
    parts = []
    for field, times in weights.items():
        parts += [page.get(field, "")] * times
    return " ".join(parts)
# --- answer ends ---


'''
main = '''def scored(query, pages, weights=WEIGHTS):
    """The score of each page, with a word of each field counted as
    often as the weight of the field says."""
    texts = []
    for page in pages:
        texts.append(text_of(page, weights))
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
    back = PAGES[6]
    try:
        text_of(PAGES[2])
    except KeyError:
        print("NOT OK: the page Gift cards has no tags and text_of raised KeyError; a page "
              "that lacks a field has no words in it")
        sys.exit(1)
    often, length = matches(QUERY, text_of(back))
    if often == 0:
        print("NOT OK: the text of the page Send an item back has no word of the query; its "
              "tags have the word refund")
        sys.exit(1)
    if (often, length) != (3, 42):
        print(f"NOT OK: in the text of the page Send an item back the word refund is counted "
              f"{often} and the words {length}; its tags have the word once and their weight "
              "is 3, so 3 and 42 are right: the title five times, the body, and the tags "
              "three times")
        sys.exit(1)
    try:
        alone = matches(QUERY, text_of(back, {"tags": 2}))
    except KeyError:
        print("NOT OK: with a weight for the tags alone text_of raised KeyError; the fields "
              "of the text are those that have a weight, and no others")
        sys.exit(1)
    if alone != (2, 4):
        print(f"NOT OK: with a weight of 2 for the tags alone the word refund is counted "
              f"{alone[0]} and the words {alone[1]} in the text of the page Send an item back; "
              "its two tags twice are 4 words with the word refund 2 times")
        sys.exit(1)
    found = scored(QUERY, PAGES)
    order = ranked(PAGES, found)
    print(f"{len(PAGES)} pages and the query: {QUERY}")
    print(f"{'page':<19}{'matches':>10}{'score':>7}")
    for page, value in zip(PAGES, found):
        often, length = matches(QUERY, text_of(page))
        print(f"{page['title']:<19}{often:>4} of {length:>2}{value:>7.2f}")
    print(f"the first three are: {', '.join(order[:3])}")
    place = order.index(back["title"]) + 1
    print(f"the page Send an item back is now number {place} of {len(PAGES)}")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Title weight lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
help center with queries. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
