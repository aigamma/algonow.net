"""The trace that the animation must replay, derived from the lesson files:
for each prompt its chance, its draw and whether it was picked; how many
prompts of each chance were picked and what they weigh; the share as shipped,
with the rule, and of all the prompts; then what the labels are worth, by
both versions of the practice variation. And, for the port of the functions
that the animation runs on, what Python gives for other inputs."""
import random

from pick_weights import practice_answer, solution, starter

# Margins made by hand: both sides of each step of the chances, and the ends.
MARGINS = [0, 0.03, 0.19, 0.2, 0.21, 0.49, 0.5, 0.51, 0.99, 1, 0.1999, 0.4999]
# Parts and wholes made by hand: the shares of the lesson, shares that end exactly on a 5 in the second place
# (where Python rounds to the even digit), thirds, nothing and everything, and a whole of zero.
SHARES = [(6, 11), (17.0, 24.0), (14, 20), (1, 16), (3, 16), (5, 16), (7, 16), (9, 16), (1, 8), (3, 8), (1, 32), (1, 3), (2, 3), (0, 5), (5, 5), (1, 7), (1, 1000), (1, 2000), (3, 2000), (8.5, 11), (1, 0), (0, 0), (0.0, 0.0)]
# Labeled prompts made by hand: the labels of the lesson, none, one, equal weights, a weight of 10, chances that are
# no chances (zero, below zero, above one), and a chance that is not one of the lesson's.
LISTS = [[(1, 0.03, 1.0, False), (2, 0.08, 1.0, False), (3, 0.12, 1.0, True), (4, 0.17, 1.0, False), (5, 0.22, 0.5, True), (6, 0.27, 0.5, False), (9, 0.42, 0.5, False), (10, 0.47, 0.5, True), (14, 0.67, 0.25, True), (17, 0.81, 0.25, True),
          (20, 0.96, 0.25, True)],
         [], [(7, 0.9, 0.25, True)], [(7, 0.9, 0.25, False)], [(1, 0.6, 0.25, True), (2, 0.7, 0.25, False), (3, 0.8, 0.25, True)], [(1, 0.1, 1.0, True), (2, 0.1, 1.0, True), (3, 0.1, 1.0, False), (4, 0.9, 0.25, True)],
         [(1, 0.1, 1.0, False), (2, 0.9, 0.1, True)], [(1, 0.1, 1.0, True), (2, 0.9, 0.0, True)], [(1, 0.1, 1.0, True), (2, 0.9, -0.5, False)], [(1, 0.1, 1.0, True), (2, 0.9, 1.5, False)], [(1, 0.3, 0.75, True), (2, 0.3, 0.75, False), (3, 0.6, 0.3, True)],
         [(3, 0.9, 0.25, False), (1, 0.1, 1.0, True)]]
# Prompts and draws made by hand: a draw equal to its chance, a draw of zero, and draws just below and above.
PICKS = [([(1, 0.1, True), (2, 0.3, False), (3, 0.7, True)], [0.999, 0.5, 0.25]), ([(1, 0.1, True), (2, 0.3, False), (3, 0.7, True)], [0.0, 0.0, 0.0]), ([(1, 0.1, True), (2, 0.3, False), (3, 0.7, True)], [0.5, 0.499, 0.249]),
         ([(4, 0.2, False), (5, 0.5, True), (6, 0.19, True)], [0.6, 0.3, 0.6]), ([(4, 0.2, False), (5, 0.5, True)], [0.4, 0.2]), ([], [])]


class Given:
    """A generator that hands out numbers that were given to it, in their order, as random() of a real one does."""

    def __init__(self, numbers):
        self.numbers, self.at = list(numbers), 0

    def random(self):
        self.at += 1
        return self.numbers[self.at - 1]


def draws(seed, count):
    """The first numbers that a generator with a seed hands out."""
    rng = random.Random(seed)
    return [rng.random() for _ in range(count)]


def tried(function, *given):
    """What a function gives, or the name of its error and what it says. What a division by zero says is left
    out: Python words it in more than one way."""
    try:
        found = function(*given)
    except ZeroDivisionError:
        return {"error": "ZeroDivisionError"}
    except (KeyError, TypeError, ValueError) as error:
        return {"error": type(error).__name__, "says": str(error)}
    return list(found) if isinstance(found, tuple) else found


def groups(prompts, labeled):
    """For each chance, in the order in which it first comes: how many prompts have it, how many of them were
    picked, and what the picked ones weigh together."""
    found = {}
    for number, margin, agrees in prompts:
        found.setdefault(solution.chance_of(margin), [0, 0, 0.0])[0] += 1
    for number, margin, chance, agrees in labeled:
        found[chance][1] += 1
        found[chance][2] += 1 / chance
    return [[chance, *counts] for chance, counts in found.items()]


def counts(labeled):
    """The weights of some labels, in the order in which they first come, each with how many labels have it."""
    found = {}
    for number, margin, chance, agrees in labeled:
        found[1 / chance] = found.get(1 / chance, 0) + 1
    return [[weight, count] for weight, count in found.items()]


def derive_trace():
    prompts = solution.PROMPTS
    numbers = draws(solution.SEED, len(prompts))
    labeled = solution.picked(prompts, random.Random(solution.SEED))
    sent = {number: chance for number, margin, chance, agrees in labeled}
    rows = [{"id": number, "margin": margin, "agrees": agrees, "chance": solution.chance_of(margin), "draw": draw, "picked": number in sent, "weight": 1 / sent[number] if number in sent else None} for (number, margin, agrees), draw in zip(prompts, numbers, strict=True)]
    agreed, size = solution.plain(labeled)
    heavy, total = solution.weighted(labeled)
    truth, traffic = solution.plain(prompts)
    worth = practice_answer.effective(practice_answer.LABELED)
    return {"seed": solution.SEED, "prompts": rows, "groups": groups(prompts, labeled), "shipped": {"agreed": agreed, "size": size, "share": solution.share(agreed, size)}, "rule": {"agreed": heavy, "total": total, "share": solution.share(heavy, total)},
            "truth": {"agreed": truth, "size": traffic, "share": solution.share(truth, traffic)},
            "practice": {"labeled": [list(row) for row in practice_answer.LABELED], "shipped": starter.effective(starter.LABELED), "answer": worth, "text": f"{worth:.1f}", "counts": counts(practice_answer.LABELED)}}


def derive_checking():
    """What Python gives, for the port to be held against: the chance of margins made by hand; shares of parts and
    wholes; for lists of labeled prompts the plain count, the weighted one, and what the labels are worth by both
    versions of the practice variation; and the prompts that are picked with draws made by hand."""
    lists = [{"labeled": [list(row) for row in labeled], "plain": tried(solution.plain, labeled), "weighted": tried(solution.weighted, labeled), "shipped": tried(starter.effective, labeled), "answer": tried(practice_answer.effective, labeled)} for labeled in LISTS]
    picks = [{"prompts": [list(prompt) for prompt in prompts], "draws": numbers, "picked": [list(row) for row in solution.picked(prompts, Given(numbers))]} for prompts, numbers in PICKS]
    return {"chances": [[margin, solution.chance_of(margin)] for margin in MARGINS], "shares": [[part, whole, tried(solution.share, part, whole)] for part, whole in SHARES], "lists": lists, "picks": picks}
