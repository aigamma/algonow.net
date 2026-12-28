"""The trace that the animation must replay, derived from the lesson files:
the slices from the smallest chance on, each with its counts, its chance and
whether it is flagged by itself and with the rule; the two bars; then the
practice variation, with the slices that are flagged in turn, the bar of each
and the slice that ends it. And, for the port of the functions that the
animation runs on, what Python gives for other counts and other chances."""
import random

from stricter_bar import practice_answer, solution, starter

# Chances made by hand, each list for one purpose: the lesson's own kind, nothing at all, one slice at the bar, two
# equal chances, every slice flagged in turn, and the five lists that the practice file checks itself with.
MADE = [
    [["a", 0.001], ["b", 0.03], ["c", 0.035], ["d", 0.04]],
    [["a", 0.014], ["b", 0.5], ["c", 0.6], ["d", 0.7]],
    [["late", 0.03], ["early", 0.001]],
    [["a", 0.001], ["b", 0.02], ["c", 0.04]],
    [["a", 0.001], ["b", 0.002], ["c", 0.003]],
    [],
    [["only", 0.05]],
    [["only", 0.0501]],
    [["first", 0.02], ["second", 0.02]],
    [["first", 0.03], ["second", 0.03]],
    [["x", 0.0125], ["y", 0.0125], ["z", 0.9], ["w", 0.9]],
    [["x", 0.012], ["y", 0.0166], ["z", 0.0251], ["w", 0.04]],
    [["x", 0.012], ["y", 0.0166], ["z", 0.025], ["w", 0.06]],
    [["big", 1.0], ["small", 0.0]],
    [["a", 0.2], ["b", 0.1], ["c", 0.3]],
]
ALPHAS = [0.05, 0.1, 0.01]


def tried(function, *given):
    """What a function gives, or the name of its error."""
    try:
        return function(*given)
    except (ValueError, IndexError, KeyError, TypeError, ZeroDivisionError) as error:
        return {"error": type(error).__name__}


def derive_trace():
    values = solution.chances(solution.SLICES)
    names = sorted(values, key=values.get)
    alone, together = solution.each_alone(values), solution.all_together(values)
    shipped = starter.in_turn(starter.chances(starter.SLICES))
    turn = practice_answer.in_turn(practice_answer.chances(practice_answer.SLICES))
    slices = []
    for name in names:
        lost, won = solution.SLICES[name]
        slices.append({"name": name, "lost": lost, "won": won, "chance": values[name], "alone": name in alone, "together": name in together})
    return {"alpha": solution.ALPHA, "slices": slices, "bars": {"alone": solution.ALPHA, "together": solution.ALPHA / len(values)}, "flagged": {"alone": alone, "together": together},
            "practice": {"shipped": shipped, "turn": turn, "bars": [solution.ALPHA / (len(names) - place) for place in range(min(len(turn) + 1, len(names)))],
                         "ends": names[len(turn)] if len(turn) < len(names) else None}}


def derive_checking():
    """What Python gives, for the port to be held against: chance for every pair of counts up to twelve and for some
    larger ones, and the way each is printed with four places; and, for lists of chances made by hand and for 40
    seeded ones, at three values of alpha, the slices that are flagged by themselves, all together, and in turn by
    both versions of the practice variation."""
    rng = random.Random(1691)
    counts = [[lost, won] for lost in range(13) for won in range(13)] + [[20, 20], [25, 5], [5, 25], [30, 10], [40, 0], [0, 40], [22, 18], [35, 5]]
    cases = []
    for pairs in MADE:
        for alpha in ALPHAS:
            cases.append([pairs, alpha])
    for _ in range(40):
        pairs = [[f"s{number}", solution.chance(rng.randint(3, 16), rng.randint(0, 6))] for number in range(rng.randint(1, 8))]
        rng.shuffle(pairs)
        cases.append([pairs, rng.choice(ALPHAS + [0.2])])
    told = []
    for pairs, alpha in cases:
        values = dict(pairs)
        told.append([pairs, alpha, solution.each_alone(values, alpha), solution.all_together(values, alpha), starter.in_turn(values, alpha), practice_answer.in_turn(values, alpha)])
    return {"chances": [[lost, won, solution.chance(lost, won)] for lost, won in counts], "shown": [[lost, won, f"{solution.chance(lost, won):.4f}"] for lost, won in counts], "cases": told,
            "refused": [[given, tried(solution.chance, *given)] for given in ([-1, 3], [3, -1], [-1, -1])]}
