"""Worked example: expand the abbreviations of a query from a glossary.

Orbit's handbook search matches the words of a question against the words
of each page. Staff type abbreviations, such as PTO and SSO, and the
handbook mostly writes them out. So a question with an abbreviation found
nothing, or it found a page that happened to share another word. This file
looks each typed word up in a glossary and adds its long form to the
query. An added long form has to stand in the page as a phrase, and it
counts half as much as a word that was typed.

Input: ten pages, a glossary of four abbreviations, and eight queries with
the page that answers each, all inline.
Output: the pages found for each query as typed and with the glossary,
and how many queries have their page first.
Run alone: python solution.py
"""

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

GLOSSARY = {
    "pto": "paid time off",
    "sso": "single sign on",
    "2fa": "two factor authentication",
    "wfh": "work from home",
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
    """The long forms to add: one for each typed word that the glossary
    knows. Only typed words are looked up, so nothing is expanded twice."""
    added = []
    for word in typed:
        if word in glossary:
            added.append(glossary[word])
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
    print(f"{len(PAGES)} pages, {len(GLOSSARY)} abbreviations in the glossary, {len(QUERIES)} queries")

    print(f"\n{'query':<13}{'added from the glossary':<27}{'as typed':<20}with the glossary")
    for query, answer in QUERIES:
        added = expand(once(words(query)), GLOSSARY)
        note = ", ".join(added)
        if not added:
            note = "nothing"
        print(f"{query:<13}{note:<27}{shown(search_shipped(query, PAGES)):<20}{shown(search(query, PAGES, GLOSSARY))}")

    typed_right = first_right(QUERIES, PAGES, {})
    glossary_right = first_right(QUERIES, PAGES, GLOSSARY)
    print(f"\nas typed:           {typed_right} of {len(QUERIES)} queries have their page first")
    print(f"with the glossary:  {glossary_right} of {len(QUERIES)} queries have their page first")
    typed_found = 0
    glossary_found = 0
    for query, answer in QUERIES:
        typed_found += len(search_shipped(query, PAGES))
        glossary_found += len(search(query, PAGES, GLOSSARY))
    print(f"pages found for the {len(QUERIES)} queries: {typed_found} as typed, {glossary_found} with the glossary")
    alone = shown(search("pto", PAGES, GLOSSARY))
    print(f"what was typed stands before what was added, for the query pto: {alone}")

    assert search_shipped("sso", PAGES) == [], "nobody writes sso in the handbook"
    assert search("sso", PAGES, GLOSSARY) == [("p03", 0.5)]
    assert search("pto rules", PAGES, GLOSSARY)[0] == ("p02", 1.5)
    assert search("pto", PAGES, GLOSSARY) == [("p01", 1.0), ("p02", 0.5)]
    assert search("laptop", PAGES, GLOSSARY) == search_shipped("laptop", PAGES), "a query without an abbreviation is not changed"
    assert glossary_right == len(QUERIES)
    print("\nOK")
