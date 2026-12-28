"""The trace that the animation must replay, derived from the lesson files:
for each model its marks, its share on the first wording, its share over all
the wordings, the share of questions that it answers in every wording, and
its share for each wording; the model that is ahead each way; then the
questions that depend on the wording, by both versions of the practice
variation. And, for the port of the functions that the animation runs on,
what Python gives for other inputs."""
from wordings import practice_answer, solution, starter

# Tables of marks made by hand: the two of the lesson, one question, one wording, every answer right, every answer
# wrong, shares that end exactly on a 5 after their first place (where Python rounds to the even digit), two
# questions with the same marks, a question with fewer wordings than the first, one with more, and no question.
TABLES = [list(solution.RESULTS["A"]), list(solution.RESULTS["B"]), [(1, 0, 1)], [(1,), (0,), (1,), (1,)], [(1, 1), (1, 1)], [(0, 0), (0, 0)], [(1, 0, 0, 0)] * 3 + [(0, 0, 0, 0)], [(1, 1, 1, 0)] * 5 + [(0, 0, 0, 0)] * 11,
          [(1, 0), (1, 0), (1, 1)], [(1, 1, 1), (1, 0)], [(1, 1), (1, 0, 1)], [(1, 1), (0, 1), (1,)], [], [(1, 1, 1), (1, 0, 1), (0, 0, 0), (0, 0, 1)]]
# Scores made by hand: one name ahead, two names with the same score, one name, and scores below zero.
SCORES = [{"A": 0.75, "B": 0.875}, {"A": 0.75, "B": 0.625}, {"A": 0.5, "B": 0.5}, {"only": 0.0}, {"first": -1.0, "second": -0.5, "third": -0.5}, {"x": 0.1, "y": 0.3, "z": 0.2}]
# Shares made by hand, for the way a share is written in percent with one place.
SHARES = [0.75, 0.875, 0.625, 0.5, 0.125, 0.0625, 0.1875, 0.3125, 0.4375, 0.5625, 1 / 3, 2 / 3, 0.0, 1.0, 0.768, 0.5975, 0.6275, 0.2425, 0.0005, 0.9995]


def tried(function, *given):
    """What a function gives, or the name of its error and what it says. What a division by zero says is left
    out, since Python words it in more than one way; and where zip stops because one of its rows is shorter, its
    own words, which name the place of the row, are put into the words of this lesson."""
    try:
        found = function(*given)
    except ZeroDivisionError:
        return {"error": "ZeroDivisionError"}
    except (IndexError, KeyError, TypeError, ValueError) as error:
        if str(error).startswith("zip() argument"):
            return {"error": "ValueError", "says": "rows of one length"}
        if "empty" in str(error):
            return {"error": "ValueError", "says": "no score"}
        return {"error": type(error).__name__, "says": str(error)}
    return list(found) if isinstance(found, tuple) else found


def percent(share):
    """A share as the file prints it."""
    return f"{share:.1%}"


def derive_trace():
    models, shipped, ruled, held = [], {}, {}, {}
    for name, marks in solution.RESULTS.items():
        shipped[name] = solution.first_wording(marks)
        ruled[name], held[name] = solution.every_wording(marks)
        columns = solution.by_wording(marks)
        models.append({"name": name, "marks": [list(row) for row in marks], "first": shipped[name], "all": ruled[name], "held": held[name], "by": columns,
                       "text": {"first": percent(shipped[name]), "all": percent(ruled[name]), "held": percent(held[name]), "by": [percent(value) for value in columns]},
                       "counts": {"first": sum(row[0] for row in marks), "right": sum(sum(row) for row in marks), "asked": sum(len(row) for row in marks), "held": sum(all(row) for row in marks)}})
    old, new = solution.ahead(shipped), solution.ahead(ruled)
    first = next(iter(solution.RESULTS.values()))
    return {"questions": len(first), "wordings": len(first[0]), "models": models, "shipped": {"ahead": old, "text": percent(shipped[old])}, "rule": {"ahead": new, "text": percent(ruled[new]), "held": percent(held[new])},
            "practice": {"shipped": [[name, starter.depends(marks)] for name, marks in starter.RESULTS.items()], "answer": [[name, practice_answer.depends(marks)] for name, marks in practice_answer.RESULTS.items()]}}


def derive_checking():
    """What Python gives, for the port to be held against: for tables of marks made by hand the share on the first
    wording, the two shares of the rule, the share for each wording and the questions that depend on the wording
    by both versions of the practice variation; the name that is ahead for scores made by hand; and shares as they
    are written in percent."""
    tables = [{"marks": [list(row) for row in marks], "first": tried(solution.first_wording, marks), "every": tried(solution.every_wording, marks), "by": tried(solution.by_wording, marks), "shipped": starter.depends(marks),
               "answer": tried(practice_answer.depends, marks)} for marks in TABLES]
    return {"tables": tables, "scores": [[list(scores.items()), tried(solution.ahead, scores)] for scores in SCORES + [{}]], "shares": [[share, percent(share)] for share in SHARES]}
