"""The trace that the animation must replay, derived from the lesson files:
the numbers of both weeks as shipped and with the rule, how many stored
examples read as another class, the map that is kept, and both versions
of the practice variation."""
from class_numbers import practice_answer, solution, starter


def derive_trace():
    week_one, week_two = list(solution.WEEK_ONE), list(solution.WEEK_TWO)
    labels = week_one + week_two
    first, classes_one = solution.numbers_as_shipped(week_one)
    second, classes_two = solution.numbers_as_shipped(week_two)
    stored = first + second
    shipped = {"one": classes_one, "two": classes_two, "stored": stored, "read": [classes_two[number] for number in stored], "wrong": solution.misread(stored, classes_two, labels)}

    number_of = {}
    kept = solution.numbers_with(number_of, week_one)
    names_one = solution.names_of(number_of)
    kept += solution.numbers_with(number_of, week_two)
    names_two = solution.names_of(number_of)
    rule = {"one": names_one, "two": names_two, "stored": kept, "read": [names_two[number] for number in kept], "wrong": solution.misread(kept, names_two, labels), "map": dict(number_of)}

    def practice(module):
        number_of, retired = dict(module.NUMBER_OF), set()
        module.retire(number_of, retired, "bug")
        module.numbers_with(number_of, retired, ["returns"])
        holders = {}
        for label, number in number_of.items():
            holders.setdefault(number, []).append(label)
        return {"map": dict(number_of), "order": list(number_of), "retired": sorted(retired), "new": number_of["returns"], "shared": [holder for holder in holders.values() if len(holder) > 1]}

    return {"labels": labels, "weeks": [len(week_one), len(week_two)], "shipped": shipped, "rule": rule, "practice": {"retire": "bug", "added": "returns", "shipped": practice(starter), "answer": practice(practice_answer)}}
