"""Shared by the lesson's tests: where the files are, how to run one alone,
a list of real words with their plurals, and seeded pages and queries made
from it. The lesson files do not import this module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "plural_match"
FIXTURES = HERE.parent / "fixtures"

# Sixty words with their plurals, by the way the plural is made: 30 that add an s, 10 that change y to ies, 10 that add
# es after a hissing sound, 4 whose own last letters are ie, and 6 that follow no rule. And five pairs of words that
# are not one word and its plural, though one is the other with an s: the news and what is new, the customs at a
# border and a custom order.
PAIRS = {
    "s": [(word, word + "s") for word in "refund invoice order parcel ticket account password payment coupon device charge receipt voucher subscription shipment reminder document message contact driver filter report setting token card plan seat team label credit".split()],
    "ies": [("policy", "policies"), ("delivery", "deliveries"), ("currency", "currencies"), ("company", "companies"), ("category", "categories"), ("warranty", "warranties"), ("country", "countries"), ("query", "queries"), ("entry", "entries"), ("activity", "activities")],
    "es": [("address", "addresses"), ("box", "boxes"), ("tax", "taxes"), ("class", "classes"), ("process", "processes"), ("inbox", "inboxes"), ("batch", "batches"), ("wish", "wishes"), ("bonus", "bonuses"), ("crash", "crashes")],
    "ie": [("movie", "movies"), ("cookie", "cookies"), ("calorie", "calories"), ("selfie", "selfies")],
    "odd": [("child", "children"), ("person", "people"), ("man", "men"), ("foot", "feet"), ("mouse", "mice"), ("analysis", "analyses")],
}
OTHER = [("news", "new"), ("customs", "custom"), ("goods", "good"), ("premises", "premise"), ("means", "mean")]
ALSO = "status access business series lens bus gas glass police university universe organ organization general generation busy".split()
FILLER = "how to the for your with and change check find where when why can not open close send get set use add remove update cancel new good custom mean premise about from into after before without".split()

# The seeded search. A page is about two of the sixty words, each written in its singular or its plural by the toss
# of a coin, with five small words around them, and now and then one of the five words that only look like a plural.
# A query asks for the two words of a page, each again in its singular or its plural by the toss of a coin, and three
# times in ten with one of the small words of the page. A search gives the page with the highest score, where a word
# that few pages have counts for more; it is right when that page is the one that the query was made from. 300 pages
# and 2,000 queries a run, five runs.
#
# The pages and the queries are made up. The words and their plurals are real, so what the rule does with each pair
# is a fact about the rule; how often a search is right is a number of this made-up search alone.
RUN = {"seed": 16801, "runs": 5, "pages": 300, "queries": 2000, "extra": 0.15, "small": 0.3}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def same(word):
    """No rule: a word as it is."""
    return word


def harsh(word):
    """A rule that cuts much more: the first of fourteen endings that a word has, if three letters are left."""
    for ending in ("ization", "ation", "ment", "ness", "ing", "ies", "ity", "ed", "ly", "es", "er", "s", "e", "y"):
        if word.endswith(ending) and len(word) - len(ending) >= 3:
            return word[:-len(ending)]
    return word


def one_apart(one, other):
    """Whether two words are the same, or differ by one letter that is added, left out or changed."""
    if abs(len(one) - len(other)) > 1:
        return False
    short, long = sorted((one, other), key=len)
    place = 0
    while place < len(short) and short[place] == long[place]:
        place += 1
    return short[place:] == long[place + 1:] if len(short) < len(long) else short[place + 1:] == long[place + 1:]


def joined(rule):
    """For each way of making a plural, how many of the pairs a rule brings to one form; and which of the pairs that
    are not one word it brings to one form."""
    return {kind: sum(1 for one, many in pairs if rule(one) == rule(many)) for kind, pairs in PAIRS.items()}, [list(pair) for pair in OTHER if rule(pair[0]) == rule(pair[1])]


def groups(rule):
    """The words of the whole list that a rule brings to one form though they are no pair of the list."""
    words = sorted({word for pairs in PAIRS.values() for pair in pairs for word in pair} | {word for pair in OTHER for word in pair} | set(FILLER) | set(ALSO))
    known = {frozenset(pair) for pairs in PAIRS.values() for pair in pairs}
    found = {}
    for word in words:
        found.setdefault(rule(word), []).append(word)
    return [group for group in found.values() if len(group) > 1 and frozenset(group) not in known]


@functools.lru_cache(maxsize=None)
def world(seed):
    """One seeded run: the pages, each a list of words, and the queries, each with the page it was made from."""
    rng = random.Random(seed)
    nouns = [pair for kind in ("s", "ies", "es", "ie", "odd") for pair in PAIRS[kind]]
    pages, about = [], []
    for _ in range(RUN["pages"]):
        keys = rng.sample(nouns, 2)
        text = [rng.choice(pair) for pair in keys] + rng.sample(FILLER, 5)
        if rng.random() < RUN["extra"]:
            text.append(rng.choice(OTHER)[0])
        rng.shuffle(text)
        pages.append(text)
        about.append(keys)
    queries = []
    for _ in range(RUN["queries"]):
        target = rng.randrange(RUN["pages"])
        query = [rng.choice(pair) for pair in about[target]]
        if rng.random() < RUN["small"]:
            query.append(rng.choice([word for word in pages[target] if word in FILLER]))
        queries.append((target, query))
    return pages, queries


def right(seed, for_query, for_page, loose=False):
    """For how many of the queries of a run the search gives the page that the query was made from, with one rule
    for the words of the query and one for the words of the pages. With loose, a word of the query also counts
    when a word of the page is one letter apart from it. Of pages with one score the earliest is given."""
    pages, queries = world(seed)
    holds = {}
    for number, text in enumerate(pages):
        for word in sorted({for_page(word) for word in text}):
            holds.setdefault(word, []).append(number)
    weight = {word: math.log(len(pages) / len(numbers)) for word, numbers in holds.items()}
    good = 0
    for target, query in queries:
        scores = {}
        for word in sorted({for_query(word) for word in query}):
            gained = {}
            for other in (sorted(other for other in holds if one_apart(word, other)) if loose else [word] if word in holds else []):
                for number in holds[other]:
                    gained[number] = max(gained.get(number, 0.0), weight[other])
            for number, value in gained.items():
                scores[number] = scores.get(number, 0.0) + value
        top = min(scores, key=lambda number: (-scores[number], number)) if scores else None
        good += top == target
    return good


@functools.lru_cache(maxsize=None)
def measured():
    """Every way of reading the words, as the number of the 10,000 queries of five runs that find their page: no rule,
    the rule of the lesson on both sides, on the query alone, on the pages alone, the answer of the practice variation
    on both sides, the harsh rule on both sides, and a loose match of words that are one letter apart."""
    from plural_match import practice_answer, solution
    ways = {"shipped": (same, same, False), "rule": (solution.stem, solution.stem, False), "query alone": (solution.stem, same, False), "pages alone": (same, solution.stem, False),
            "practice": (practice_answer.stem, practice_answer.stem, False), "harsh": (harsh, harsh, False), "one letter apart": (same, same, True)}
    return {name: sum(right(RUN["seed"] + number, *way) for number in range(RUN["runs"])) for name, way in ways.items()}
