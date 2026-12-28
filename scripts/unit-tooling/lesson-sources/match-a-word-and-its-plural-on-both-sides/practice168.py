"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/match-a-word-and-its-plural-on-both-sides/python/src/plural_match')

top = '''import sys

PAGES = {
    "refunds": "how refunds are paid back to your card",
    "policy": "our policy for a late delivery",
    "invoice": "download an invoice for an order",
    "address": "change the address on your account",
}

QUERY = "addresses on accounts"
WORDS = ["boxes", "addresses", "invoices", "cases", "policies"]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Some plurals end in es: an address has addresses, and a box has boxes.
As shipped, stem cuts their s alone, and addresses gives addresse,
which is not the word address. Change stem so that the ending es is cut
after ss and after x: addresses gives address, and boxes gives box. A
word like invoices or cases still loses its s alone.

Expected:   addresses on accounts finds address by 3 words
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the ending es is cut after ss and after x.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def stem(word):
    """Your change goes here. As shipped: a word without its plural
    ending. policies gives policy and refunds gives refund; a short
    word, and a word that ends in ss or us, is left as it is."""
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us")):
        return word[:-1]
    return word


'''
answer = '''# --- answer begins ---
def stem(word):
    """A word without its plural ending. policies gives policy,
    addresses gives address and boxes gives box, and refunds gives
    refund; a short word, and a word that ends in ss or us, is left as
    it is."""
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 4 and word.endswith(("sses", "xes")):
        return word[:-2]
    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us")):
        return word[:-1]
    return word
# --- answer ends ---


'''
main = '''def stemmed(text):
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


if __name__ == "__main__":
    got = stem("boxes")
    if got != "box":
        print(f"NOT OK: stem gives {got} for boxes; a box has boxes, so after an x the whole "
              "ending es goes, and not the s alone")
        sys.exit(1)
    got = stem("addresses")
    if got != "address":
        print(f"NOT OK: stem gives {got} for addresses; after ss the ending es goes, and the "
              "two letters s stay: address")
        sys.exit(1)
    got = stem("invoices")
    if got != "invoice":
        print(f"NOT OK: stem gives {got} for invoices; the word is invoice, so its e stays: "
              "the ending es is cut after ss and after x, and after nothing else")
        sys.exit(1)
    got = stem("cases")
    if got != "case":
        print(f"NOT OK: stem gives {got} for cases; one s before the es is not enough, since "
              "the word is case: look for the four letters sses")
        sys.exit(1)
    print(f"{'word':<12}its stem")
    for word in WORDS:
        print(f"{word:<12}{stem(word)}")
    name, count = best(QUERY, PAGES, stemmed)
    print(f"{QUERY} finds {name} by {count} words")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Plural match lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a list of
real word pairs and on seeded pages and queries. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
