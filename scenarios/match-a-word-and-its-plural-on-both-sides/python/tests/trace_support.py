"""The trace that the animation must replay, derived from the lesson files:
for each page its words as shipped and with the rule; for each query its words
both ways, how many of them each page has, and the page that the search gives;
how many queries find their page each way; then the query of the practice
variation with both versions of stem. And, for the port of the functions that
the animation runs on, what Python gives for other words, texts and pages."""
import random

from lesson_support import FILLER, OTHER, PAIRS
from plural_match import practice_answer, solution, starter

# Words made by hand, each for one purpose: plurals of every kind, words that end in s and are no plural, short words,
# and words with capital letters, which stem does not touch.
WORDS = ["refunds", "refund", "policies", "policy", "ties", "pies", "flies", "address", "addresses", "boxes", "box", "status", "bus", "gas", "yes", "is", "s", "", "news", "glass", "glasses", "cases", "invoices", "taxes", "axes", "classes", "mess", "messes", "ies", "sies", "xes",
         "sses", "asses", "Refunds", "POLICIES", "this", "does", "series", "movies", "bonus", "bonuses", "us", "plus", "ss", "kiss", "kisses", "y", "cities", "city", "wishes", "matches"]
TEXTS = ["", "   ", "Late Deliveries", "  two  spaces ", "refunds REFUNDS Refunds", "a b c", "tab\tand\nline", "one"]
SEARCHES = [["refund for my cards", [["refunds", "how refunds are paid back to your card"], ["invoice", "download an invoice for an order"]]], ["nothing here", [["a", "x y"], ["b", "z"]]], ["x", []], ["", [["a", "x"]]], ["tie tie", [["first", "a tie"], ["second", "tie b"]]],
            ["more words here", [["few", "words"], ["many", "more words here"]]], ["Policies", [["policy", "our POLICY"]]], ["boxes and addresses", [["box", "a box"], ["address", "an address"], ["both", "address box"]]]]


def tried(function, *given):
    """What a function gives, or the name of its error."""
    try:
        return function(*given)
    except (ValueError, IndexError, KeyError, TypeError, AttributeError) as error:
        return {"error": type(error).__name__}


def counted(query, pages, words):
    """How many of the words of a query each page has, with one function for both sides."""
    return [[name, len(set(words(query)) & set(words(text)))] for name, text in pages.items()]


def derive_trace():
    pages = [{"name": name, "text": text, "plain": solution.plain(text), "rule": solution.stemmed(text)} for name, text in solution.PAGES.items()]
    queries, found, most = [], {"shipped": 0, "rule": 0}, 0
    for query, wanted in solution.QUERIES:
        old, new = solution.best(query, solution.PAGES, solution.plain), solution.best(query, solution.PAGES, solution.stemmed)
        found["shipped"] += old[0] == wanted
        found["rule"] += new[0] == wanted
        most = max(most, old[1])
        queries.append({"text": query, "wanted": wanted, "shipped": {"words": solution.plain(query), "counts": counted(query, solution.PAGES, solution.plain), "best": list(old), "told": solution.told(old)},
                        "rule": {"words": solution.stemmed(query), "counts": counted(query, solution.PAGES, solution.stemmed), "best": list(new), "told": solution.told(new)}})
    return {"pages": pages, "queries": queries, "found": found, "most": most,
            "practice": {"query": starter.QUERY, "words": starter.WORDS, "shipped": {"stems": [starter.stem(word) for word in starter.WORDS], "best": list(starter.best(starter.QUERY, starter.PAGES, starter.stemmed))},
                         "answer": {"stems": [practice_answer.stem(word) for word in practice_answer.WORDS], "best": list(practice_answer.best(practice_answer.QUERY, practice_answer.PAGES, practice_answer.stemmed))}}}


def derive_matching():
    """What Python gives, for the port to be held against: stem, with both versions of the practice variation, for
    words made by hand and for every word of the list of pairs; plain and stemmed for texts made by hand; best both
    ways for searches made by hand; and 40 seeded searches, each over pages made of five words of the list, in their
    singular or their plural, and two small words."""
    rng = random.Random(1681)
    every = sorted({word for pairs in PAIRS.values() for pair in pairs for word in pair} | {word for pair in OTHER for word in pair} | set(FILLER))
    pairs = [pair for kind in ("s", "ies", "es", "ie") for pair in PAIRS[kind]]
    seeded = []
    for _ in range(40):
        pool = rng.sample(pairs, 5) + [("the", "the"), ("for", "for")]
        pages = {f"p{number}": " ".join(rng.choice(rng.choice(pool)) for _ in range(rng.randint(1, 5))) for number in range(rng.randint(1, 5))}
        query = " ".join(rng.choice(rng.choice(pool)) for _ in range(rng.randint(1, 4)))
        seeded.append([query, [[name, text] for name, text in pages.items()], list(solution.best(query, pages, solution.plain)), list(solution.best(query, pages, solution.stemmed)), list(practice_answer.best(query, pages, practice_answer.stemmed)),
                       counted(query, pages, solution.stemmed)])
    return {"stems": [[word, solution.stem(word), starter.stem(word), practice_answer.stem(word)] for word in WORDS + every], "texts": [[text, solution.plain(text), solution.stemmed(text)] for text in TEXTS],
            "searches": [[query, pages, list(solution.best(query, dict(pages), solution.plain)), list(solution.best(query, dict(pages), solution.stemmed)), solution.told(solution.best(query, dict(pages), solution.plain)), solution.told(solution.best(query, dict(pages), solution.stemmed))]
                         for query, pages in SEARCHES], "seeded": seeded}
