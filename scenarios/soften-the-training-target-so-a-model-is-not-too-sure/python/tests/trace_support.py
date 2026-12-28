"""The trace that the animation must replay, derived from the lesson files:
the two targets of a billing ticket; the loss against each for the shares of
the lesson; the loss along a line of gaps between the score of the label and
the other scores; where training stands after each number of steps; then both
versions of the practice variation. And, for the port of the functions that
the animation runs on, what Python gives for other inputs."""
import math
import random

from soft_target import practice_answer, solution, starter

# The gaps between the score of the label and the scores of the other classes at which the animation draws the
# loss: from 0 to 10, a tenth apart.
GAPS = [place / 10 for place in range(101)]

# Calls made by hand, each for one purpose. For target: a label, a number of classes and a soft share, with no soft
# share at all, with all of it, with one class, with a label that is none, and with a share that is none. For loss:
# what is said and what is wanted, with lists of other lengths, with a share of nothing where something is wanted,
# and where nothing is wanted. For softmax: scores that are equal, far apart, very large, one alone, and none.
TARGETS = [[0, 4, 0.0], [0, 4, 0.1], [3, 4, 0.1], [1, 3, 0.3], [0, 2, 1.0], [0, 1, 0.5], [2, 5, 0.25], [4, 4, 0.1], [-1, 4, 0.1], [0, 4, -0.1], [0, 4, 1.5], [0, 0, 0.1], [1, 4, 0.0], [2, 3, 1.0], [0, 4, 1.0]]
LOSSES = [[[0.7, 0.1, 0.1, 0.1], [1.0, 0.0, 0.0, 0.0]], [[0.7, 0.1, 0.1, 0.1], [0.925, 0.025, 0.025, 0.025]], [[0.25, 0.25, 0.25, 0.25], [0.925, 0.025, 0.025, 0.025]], [[1.0, 0.0], [1.0, 0.0]], [[1.0, 0.0], [0.9, 0.1]],
          [[0.5, 0.5], [1.0, 0.0, 0.0]], [[0.5, 0.25, 0.25], [1.0, 0.0]], [[], []], [[0.2, 0.8], [0.0, 1.0]], [[0.2, 0.8], [0.5, 0.5]], [[0.9, 0.1], [0.0, 0.0]], [[0.0, 1.0], [1.0, 0.0]]]
SCORES = [[0.0, 0.0, 0.0, 0.0], [2.0, -1.0, 0.5], [1000.0, 1001.0], [-1000.0, 0.0], [3.5], [700.0, 0.0, -700.0], [0.1, 0.2, 0.3, 0.4, 0.5], [5.0, 5.0], []]
# For saying: a share, a label and a number of classes, with one class alone, which leaves no other class to divide
# among, with a label below zero, which counts from the end of the list, and with a label that is no place at all.
SAYINGS = [[0.7, 0, 4], [0.925, 2, 4], [0.5, 1, 2], [1.0, 0, 3], [0.4, 2, 3], [0.5, 0, 1], [0.5, -1, 3], [0.5, -3, 3], [0.5, 3, 3], [0.5, -4, 3], [0.5, 0, 0]]
# Tickets of each class for the practice variation, made by hand: equal classes, one class without a ticket, one
# class alone, no ticket at all, and the tickets of the practice file.
TICKETS = [[[700, 200, 70, 30], 3, 0.1], [[700, 200, 70, 30], 0, 0.1], [[2, 2, 2, 2], 0, 0.1], [[3, 0, 1], 0, 0.2], [[5], 0, 0.3], [[0, 0, 0], 1, 0.1], [[700, 200, 70, 30], 1, 0.0], [[1, 3], 1, 1.0], [[1, 3], 2, 0.1], [[1, 3], 0, 1.2],
           [[10, 30, 60], 2, 0.5], [[], 0, 0.1]]


def nine(value):
    """A number kept to nine digits."""
    return float(f"{value:.9g}")


def tried(function, *given):
    """What a function gives, kept to nine digits, or the name of its error."""
    try:
        found = function(*given)
    except (ValueError, ZeroDivisionError, IndexError, TypeError) as error:
        return {"error": type(error).__name__}
    return [nine(value) for value in found] if isinstance(found, list) else nine(found)


def sure_at(gap, classes):
    """How sure a model is of the label when its score stands so far above the equal scores of the other classes."""
    return solution.softmax([gap] + [0.0] * (classes - 1))[0]


def derive_trace():
    classes = len(solution.CLASSES)
    hard = solution.target(0, classes)
    soft = solution.target(0, classes, solution.SOFT)
    table = []
    for sure in solution.SURE:
        said = solution.saying(sure, 0, classes)
        table.append({"sure": sure, "shipped": nine(solution.loss(said, hard)), "rule": nine(solution.loss(said, soft))})
    curve = []
    for gap in GAPS:
        said = solution.softmax([gap] + [0.0] * (classes - 1))
        curve.append({"gap": gap, "shipped": nine(solution.loss(said, hard)), "rule": nine(solution.loss(said, soft))})
    steps = []
    for count in solution.STEPS:
        old, new = solution.trained(hard, count), solution.trained(soft, count)
        steps.append({"steps": count, "shipped": nine(solution.softmax(old)[0]), "rule": nine(solution.softmax(new)[0]), "gaps": {"shipped": nine(old[0] - old[1]), "rule": nine(new[0] - new[1])}})
    tickets = starter.TICKETS
    last = len(tickets) - 1
    practice = {"tickets": tickets, "shares": [nine(count / sum(tickets)) for count in tickets], "shipped": [nine(value) for value in starter.mean_target(tickets, starter.SOFT)],
                "answer": [nine(value) for value in practice_answer.mean_target(tickets, practice_answer.SOFT)], "first": nine(practice_answer.target(0, tickets, practice_answer.SOFT)[0]),
                "last": nine(practice_answer.target(last, tickets, practice_answer.SOFT)[last])}
    return {"classes": solution.CLASSES, "soft": solution.SOFT, "targets": {"shipped": hard, "rule": [nine(value) for value in soft]}, "table": table, "lowest": nine(soft[0]), "gap": nine(math.log(soft[0] / soft[1])), "curve": curve,
            "steps": steps, "practice": practice}


def derive_training():
    """What Python gives, for the port to be held against: target, loss and softmax for calls made by hand, with the
    name of the error where there is one; both versions of target of the practice variation for tickets made by
    hand, with the mean of the targets; and 40 seeded examples with their scores after some steps of training."""
    rng = random.Random(1650)
    seeded = []
    for number in range(40):
        classes = rng.randint(2, 6)
        label = rng.randrange(classes)
        soft = rng.choice((0.0, 0.05, 0.1, 0.2, 0.5))
        steps = rng.choice((1, 2, 7, 40, 150))
        rate = rng.choice((0.1, 0.5, 1.0))
        wanted = solution.target(label, classes, soft)
        scores = solution.trained(wanted, steps, rate)
        said = solution.softmax(scores)
        seeded.append([label, classes, soft, steps, rate, [nine(value) for value in scores], [nine(value) for value in said], nine(solution.loss(said, wanted)), [nine(value) for value in solution.saying(said[label], label, classes)] if classes > 1 else None])
    return {"targets": [[given, tried(solution.target, *given)] for given in TARGETS], "losses": [[given, tried(solution.loss, *given)] for given in LOSSES], "scores": [[given, tried(solution.softmax, given)] for given in SCORES], "sayings": [[given, tried(solution.saying, *given)] for given in SAYINGS], "seeded": seeded,
            "tickets": [[given, tried(starter.target, given[1], given[0], given[2]), tried(practice_answer.target, given[1], given[0], given[2]),
                         tried(starter.mean_target, given[0], given[2]), tried(practice_answer.mean_target, given[0], given[2])] for given in TICKETS]}
