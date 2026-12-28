"""The trace that the animation must replay, derived from the lesson files:
for each row what the teacher named, what the row teaches when its shares are
read by place and by name, and what its shares add up to by place; how many
rows teach another class by place; then the row of the practice variation with
both versions. And, for the port of the functions that the animation runs on,
what Python gives for other rows."""
import random

from class_names import practice_answer, solution, starter

# Rows made by hand, each for one purpose, as the classes and the shares of a row with the classes of the training
# code: a row in the order of the training code, a row with a class fewer, a row in another order, a row with more
# shares than names and one with more names than shares, a name that the training code lacks, the same name twice, an
# old name, an old name beside its new one, no shares at all, and classes of the training code that are named twice, with
# a share for one of them and with a share for both.
FIVE = ["account", "billing", "other", "returns", "shipping"]
BY_HAND = [[["account", "billing", "other", "returns", "shipping"], [0.02, 0.03, 0.05, 0.8, 0.1], FIVE], [["account", "billing", "other", "shipping"], [0.02, 0.03, 0.05, 0.9], FIVE], [["shipping", "account", "returns", "other", "billing"], [0.02, 0.85, 0.01, 0.08, 0.04], FIVE],
           [["account", "billing"], [0.2, 0.3, 0.5], FIVE], [["account", "billing", "other"], [0.4, 0.6], FIVE], [["billing", "spam"], [0.6, 0.4], FIVE], [["spam", "billing", "eggs"], [0.2, 0.5, 0.3], FIVE], [["billing", "billing"], [0.3, 0.7], FIVE],
           [["account", "billing", "misc", "shipping"], [0.1, 0.05, 0.7, 0.15], FIVE], [["misc", "other", "billing"], [0.3, 0.4, 0.3], FIVE], [["misc"], [1.0], ["account", "billing"]], [[], [], FIVE], [[], [0.5], FIVE], [["other"], [], FIVE],
           [["billing", "account"], [0.25, 0.75], ["billing", "account", "billing"]], [["billing"], [1.0], []], [[], [], []], [["shipping", "returns"], [0.5, 0.5], FIVE], [["account", "billing", "other", "returns", "shipping", "account"], [0.1, 0.1, 0.1, 0.1, 0.1, 0.5], FIVE],
           [["other", "misc"], [0.25, 0.5], FIVE], [["a", "b", "c"], [0.2, 0.3, 0.5], ["billing", "account", "billing"]]]
TOPS = [[[0.2, 0.5, 0.3], ["a", "b", "c"]], [[0.5, 0.5], ["a", "b"]], [[1.0], ["a"]], [[], []], [[0.2, 0.9], ["a"]], [[0.0, 0.0, 0.0], ["a", "b", "c"]], [[0.3, 0.1, 0.6], ["a", "b", "c", "d"]]]


def tried(function, *given):
    """What a function gives, or the name of its error."""
    try:
        return function(*given)
    except (ValueError, IndexError, KeyError, TypeError) as error:
        return {"error": type(error).__name__}


def read(module, way, row):
    """What a row teaches when it is read one way: the target, the class with the largest share and that share."""
    target = getattr(module, way)(row, module.CLASSES)
    return {"target": target, "top": list(module.top(target, module.CLASSES))}


def derive_trace():
    rows, wrong, fixed = [], 0, 0
    for row in solution.ROWS:
        told = list(solution.top(row["shares"], row["classes"]))
        old, new = read(solution, "by_place", row), read(solution, "by_name", row)
        wrong += old["top"][0] != told[0]
        fixed += new["top"] == told
        rows.append({"text": row["text"], "classes": row["classes"], "shares": row["shares"], "told": told, "shipped": {**old, "sum": round(sum(old["target"]), 9)}, "rule": new})
    last = starter.ROWS[len(solution.ROWS)]
    return {"classes": solution.CLASSES, "rows": rows, "wrong": wrong, "fixed": fixed,
            "practice": {"renamed": starter.RENAMED, "row": {"text": last["text"], "classes": last["classes"], "shares": last["shares"]}, "shipped": tried(starter.by_name, last, starter.CLASSES), "answer": read(practice_answer, "by_name", last)}}


def derive_reading():
    """What Python gives, for the port to be held against: both ways of reading a row and both versions of the practice
    variation for rows made by hand, with the name of the error where there is one; top for lists made by hand; and 40
    seeded rows, each with classes in a seeded order of which some are left out or still have an old name."""
    rng = random.Random(1671)
    seeded = []
    for _ in range(40):
        names = rng.sample(FIVE, rng.randint(1, 5))
        if "other" in names and rng.random() < 0.4:
            names[names.index("other")] = "misc"
        raw = [rng.randint(1, 20) for _ in names]
        row = {"classes": names, "shares": [value / sum(raw) for value in raw]}
        seeded.append([names, row["shares"], tried(solution.by_place, row, FIVE), tried(solution.by_name, row, FIVE), tried(starter.by_name, row, FIVE), tried(practice_answer.by_name, row, FIVE)])
    by_hand = []
    for names, shares, classes in BY_HAND:
        row = {"classes": names, "shares": shares}
        by_hand.append([[names, shares, classes], tried(solution.by_place, row, classes), tried(solution.by_name, row, classes), tried(starter.by_name, row, classes), tried(practice_answer.by_name, row, classes)])
    return {"by hand": by_hand, "tops": [[given, tried(lambda shares, classes: list(solution.top(shares, classes)), *given)] for given in TOPS], "seeded": seeded}
