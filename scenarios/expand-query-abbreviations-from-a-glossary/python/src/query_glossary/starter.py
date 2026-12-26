"""Practice: change one behavior of the worked example.

The handbook has more than one way to write a thing out: paid time off is
also annual leave, and work from home is also remote work. So the
glossary of this file gives each abbreviation a list of long forms. As
this file is written, expand adds only the first long form of a word.
Change it so that it adds every long form of each typed word that the
glossary knows: in the order of the query, then in the order of the
glossary, and each long form once.

Hint: a loop inside the loop goes over the list of one word. The function
once, which is in the file, keeps the first of two equal items.

Expected: the two queries about wfh also find the page about remote work,
and the two about pto also find the page about annual leave: 14 pages in
all, where the first long forms found 10.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

ADDED = 0.5         # an added long form counts this much; a typed word counts 1

PAGES = [
    ("p01", "Your PTO balance is printed on the payslip."),
    ("p02", "The rules for paid time off: ask your manager two weeks ahead."),
    ("p03", "Single sign on is set up by the help desk for every new account."),
    ("p04", "Two factor authentication is required for the staff portal."),
    ("p05", "You may work from home on two days of the week."),
    ("p06", "Turn off the laptop at the end of the day and take time to save your work."),
    ("p07", "The sign on the door shows the opening hours of the office."),
    ("p08", "Travel costs are paid back on request after the trip."),
    ("p09", "Annual leave that is not taken by March is lost."),
    ("p10", "Remote work needs a quiet room and a stable line."),
]

# The practice glossary: a word can have several long forms.
GLOSSARY = {
    "pto": ["paid time off", "annual leave"],
    "sso": ["single sign on"],
    "2fa": ["two factor authentication"],
    "wfh": ["work from home", "remote work"],
}

# Each query with the page that answers it.
QUERIES = [
    ("sso", "p03"),
    ("2fa portal", "p04"),
    ("wfh days", "p05"),
    ("pto balance", "p01"),
    ("pto rules", "p02"),
    ("wfh", "p05"),
    ("2fa", "p04"),
    ("laptop", "p06"),
]


def words(text):
    """The words of a text in small letters, without the marks around them."""
    out = []
    for word in text.lower().split():
        word = word.strip(".,:;?!()")
        if word:
            out.append(word)
    return out


def once(items):
    """The items in their order, each kept the first time only."""
    out = []
    for item in items:
        if item not in out:
            out.append(item)
    return out


def expand(typed, glossary):
    """Your change goes here. As shipped only the first long form of a
    word is added."""
    added = []
    for word in typed:
        if word in glossary:
            added.append(glossary[word][0])
    return once(added)


def holds(page_words, phrase):
    """Whether a page holds a phrase: its words, one after another."""
    return " " + phrase + " " in " " + " ".join(page_words) + " "


def score(typed, added, page_words):
    """One point for each typed word that the page holds, and ADDED for
    each added long form that it holds as a phrase."""
    points = 0.0
    for word in typed:
        if word in page_words:
            points += 1
    for phrase in added:
        if holds(page_words, phrase):
            points += ADDED
    return points


def search(query, pages, glossary):
    """The pages with a score above zero as (page, score) pairs, the best
    first, and by id for two pages with one score."""
    typed = once(words(query))
    added = expand(typed, glossary)
    found = []
    for page, text in pages:
        points = score(typed, added, words(text))
        if points > 0:
            found.append((page, points))
    return sorted(found, key=lambda pair: (-pair[1], pair[0]))


def search_shipped(query, pages):
    """What shipped: the words as they were typed, and no glossary."""
    return search(query, pages, {})


def shown(found):
    """A list of results as a short text for the table."""
    if not found:
        return "nothing"
    parts = []
    for page, points in found:
        parts.append(f"{page} {points:.1f}")
    return ", ".join(parts)


def first_right(queries, pages, glossary):
    """How many queries have the page that answers them first."""
    right = 0
    for query, answer in queries:
        found = search(query, pages, glossary)
        if found and found[0][0] == answer:
            right += 1
    return right


if __name__ == "__main__":
    got = expand(["wfh"], GLOSSARY)
    if got != ["work from home", "remote work"]:
        print(f"NOT OK: every long form of a typed word is added; for wfh got {got!r}")
        sys.exit(1)
    shared = {"pto": ["paid time off", "annual leave"], "leave": ["annual leave", "time off"]}
    got = expand(["pto", "leave"], shared)
    if got != ["paid time off", "annual leave", "time off"]:
        print(f"NOT OK: a long form that two typed words share is added once; got {got!r}")
        sys.exit(1)
    got = expand(["wfh", "pto"], GLOSSARY)
    if got != ["work from home", "remote work", "paid time off", "annual leave"]:
        print(f"NOT OK: the long forms come in the order of the query, and then of the glossary; got {got!r}")
        sys.exit(1)
    got = expand(["laptop", "sso"], GLOSSARY)
    if got != ["single sign on"]:
        print(f"NOT OK: a typed word that the glossary does not know adds nothing; got {got!r}")
        sys.exit(1)

    forms = 0
    for word in GLOSSARY:
        forms += len(GLOSSARY[word])
    print(f"{len(PAGES)} pages, {len(GLOSSARY)} abbreviations with {forms} long forms in the glossary, {len(QUERIES)} queries")
    print(f"\n{'query':<13}with every long form of the glossary")
    pages_found = 0
    for query, answer in QUERIES:
        found = search(query, PAGES, GLOSSARY)
        pages_found += len(found)
        print(f"{query:<13}{shown(found)}")
    print(f"\npages found for the {len(QUERIES)} queries: {pages_found}")
    print(f"queries that have their page first: {first_right(QUERIES, PAGES, GLOSSARY)} of {len(QUERIES)}")
    print("\nOK")
