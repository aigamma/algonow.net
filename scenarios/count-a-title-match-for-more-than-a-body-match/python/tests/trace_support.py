"""The trace that the animation must replay, derived from the lesson files:
for each page how often the words of the query come in its text and how
long the text is, as shipped and with the rule, and its two scores; the
order of the pages each way; the first page for every weight up to that of
the lesson; then both versions of the practice variation. And, for the port
of the functions that the animation runs on, what Python gives for other
queries, texts and pages."""
from lesson_support import RUN, world
from title_weight import practice_answer, solution, starter

# Queries and texts made by hand, each for one purpose: a word once and twice, in a short text and a long one, in
# every text and in none; capitals; a word of the query twice; blanks of several kinds; no text and no query; and
# other values for the two numbers of the formula.
BY_HAND = [["refund", ["refund", "parcel"]], ["refund", ["refund now", "parcel"]], ["a", ["a a", "b b"]], ["a", ["a", "a", "a"]], ["a b", ["a b", "a", "c"]], ["a", ["a a a", "b"], 2.0, 0.0], ["a", ["a a a", "b"], 1.2, 1.0],
           ["Refund POLICY", ["refund Policy", "REFUND"]], ["a a", ["a", "b"]], ["", ["a"]], ["a", ["", ""]], ["a", []], ["a", ["a", ""]], ["fund", ["refund", "fund"]], ["refund policy", ["contact us"]], ["a  b", ["a\tb\nc", " b  a a ", "c"]],
           ["x", ["x x x x x x x x", "x", "y y y y"]], ["zebra", ["a b", "c d"]], ["constructor", ["constructor __proto__", "toString"]], ["a", ["a b c d e f g h", "a"], 0.0, 0.75], ["a b", ["b a", "a b"], 1.2, 0.75],
           ["a", ["a\x1fa", "a\x0bb", "a\x0cb"]], ["one two three", ["one", "two two", "three three three", "one two three"]], ["\u00c9cole", ["\u00e9cole \u00c9COLE", "ecole"]], ["\u0391\u03a3", ["\u03b1\u03c3 \u03b1\u03c2", "\u0391\u03a3"]],
           ["a", ["a\u00a0a", "a\u2003b", "a\u200bb a"]]]
SMALL = [{"title": "A b", "body": "c"}, {"title": "", "body": "c d"}, {"title": "A", "body": ""}, {"title": "x  y", "body": " z "}, {"title": "A b", "body": "c", "tags": "t u"}, {"title": "Q", "body": "r", "tags": ""}, {"body": "only a body"}, {}]
# Four small pages on which the first page changes twice as the weight grows, found by a seeded search.
TURNS = [{"title": "refund 0", "body": "y policy refund"}, {"title": "policy 1", "body": "refund refund y z y refund x refund"}, {"title": "policy 2", "body": "policy refund z z y"}, {"title": "refund 3", "body": "policy y policy"}]
WEIGHT_SETS = [{"title": 5, "body": 1, "tags": 3}, {"title": 1, "body": 1, "tags": 1}, {"tags": 2}, {"body": 1}, {}, {"title": 0, "body": 2}, {"tags": 1, "title": 2}, {"nothing": 3}, {"title": 2, "body": 1, "tags": 0}]


def nine(value):
    """A number kept to nine digits."""
    return float(f"{value:.9g}")


def nines(values):
    return [nine(value) for value in values]


def side(module, query, page, value, *weight):
    often, length = module.matches(query, module.text_of(page, *weight))
    return {"matches": often, "words": length, "score": nine(value)}


def derive_trace():
    pages = solution.PAGES
    shipped = solution.scored(solution.QUERY, pages, 1)
    counted = solution.scored(solution.QUERY, pages)
    practice = {"weights": starter.WEIGHTS}
    for name, module in (("shipped", starter), ("answer", practice_answer)):
        found = module.scored(module.QUERY, module.PAGES)
        order = module.ranked(module.PAGES, found)
        back = module.PAGES[-1]
        practice[name] = {"scores": nines(found), "order": order, "place": order.index(back["title"]) + 1, **side(module, module.QUERY, back, found[-1])}
    return {"query": solution.QUERY, "weight": solution.WEIGHT,
            "pages": [{"title": page["title"], "shipped": side(solution, solution.QUERY, page, old, 1), "rule": side(solution, solution.QUERY, page, new)} for page, old, new in zip(pages, shipped, counted)],
            "shipped": solution.ranked(pages, shipped), "rule": solution.ranked(pages, counted),
            "firsts": [solution.ranked(pages, solution.scored(solution.QUERY, pages, weight))[0] for weight in range(1, solution.WEIGHT + 1)], "practice": practice}


def derive_scoring():
    """What Python gives, for the port to be held against: the scores of texts made by hand; the text of small pages
    for several weights, with both versions of the practice variation; and for 36 pages of the seeded help center
    and 40 queries the scores with three weights, the matches in the first page, and the first three pages."""
    pages, queries, tagged = world(RUN["seed"])
    pages = [{"title": page["title"], "body": page["body"]} for page in pages[:12] + pages[60:82] + pages[240:242]]
    asked = [pages[number]["title"] for number in range(12)] + [f"d{number}a d{number}b" for number in range(12)] + [f"t{number} t{(number * 5 + 3) % 12}" for number in range(12)] + ["f1 f2 f3", "T0 U0", "t1  t1", "nothing here"]
    seeded = []
    for query in asked:
        row = {"query": query, "matches": list(solution.matches(query, solution.text_of(pages[0], 3)))}
        for weight in (1, 5, 10):
            found = solution.scored(query, pages, weight)
            row[str(weight)] = {"scores": nines(found), "first": solution.ranked(pages, found)[:3]}
        seeded.append(row)
    texts = []
    for page in SMALL:
        row = {"page": page, "weights": []}
        for weight in (0, 1, 2, 5, -1):
            try:
                row["weights"].append([weight, solution.text_of(page, weight)])
            except KeyError as error:
                row["weights"].append([weight, {"error": "KeyError", "key": error.args[0]}])
        row["fields"] = []
        for weights in WEIGHT_SETS:
            both = []
            for module in (starter, practice_answer):
                try:
                    both.append(module.text_of(page, weights))
                except KeyError as error:
                    both.append({"error": "KeyError", "key": error.args[0]})
            row["fields"].append([weights, both[0], both[1]])
        texts.append(row)
    turns = {"query": "refund policy", "pages": TURNS, "firsts": [solution.ranked(TURNS, solution.scored("refund policy", TURNS, weight))[0] for weight in range(1, 10)],
             "scores": [nines(solution.scored("refund policy", TURNS, weight)) for weight in (1, 2, 3)]}
    return {"turns": turns, "texts": [[*case[:2], *case[2:], nines(solution.scores(*case))] if len(case) > 2 else [case[0], case[1], nines(solution.scores(*case))] for case in BY_HAND], "small": texts, "pages": pages, "queries": seeded,
            "practice": [[weights, nines(practice_answer.scored(practice_answer.QUERY, practice_answer.PAGES, weights))] for weights in WEIGHT_SETS]}
