"""Score a probability with the Brier score.

Orbit has three candidate models that give every ticket a probability
that it is urgent. The pager takes the tickets with the highest
probabilities, and the staffing plan adds the probabilities up to know
how many urgent tickets to expect, so the numbers have to be right as
numbers. The script that picks a candidate took the one with the
smallest calibration error. That candidate says 0.30 for every ticket:
a third of the tickets were urgent, so it is nearly right as a number,
and it cannot tell one ticket from another.

The rule: score each probability by the square of its distance from
what happened, 1 for urgent and 0 for not, and take the mean. That is
the Brier score, and lower is better. A model cannot make it smaller
by saying anything but what it believes, so the flat model does not
win it, and neither does a model that is always sure.

Run alone: python solution.py
"""
import math

URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]
MODELS = {
    "flat": [0.3] * 12,
    "bold": [0.99] * 4 + [0.01] * 8,
    "careful": [0.8] * 4 + [0.4] + [0.05] * 6 + [0.4],
}


def accuracy(said, urgent, bar=0.5):
    """The share of the tickets that a model calls rightly, when a
    probability of at least the bar is a call of urgent."""
    right = 0
    for p, u in zip(said, urgent, strict=True):
        right += (p >= bar) == (u == 1)
    return right / len(said)


def calibration_error(said, urgent):
    """How far a probability is from the share of its tickets that were
    urgent, for the tickets that got that probability, over all tickets."""
    groups = {}
    for p, u in zip(said, urgent, strict=True):
        groups.setdefault(p, []).append(u)
    total = 0.0
    for p, outcomes in groups.items():
        total += len(outcomes) * abs(p - sum(outcomes) / len(outcomes))
    return total / len(said)


def brier(said, urgent):
    """The mean of the squared distance between the probability said and
    what happened: 0 for a model that is sure and right every time."""
    total = 0.0
    for p, u in zip(said, urgent, strict=True):
        total += (p - u) ** 2
    return total / len(said)


def expected(says, believes):
    """The squared distance that a model expects for one ticket when it
    believes one probability and says another."""
    return believes * (1 - says) ** 2 + (1 - believes) * says ** 2


def scored(models, urgent, score):
    """The score of every model, by one way of scoring."""
    scores = {}
    for name, said in models.items():
        scores[name] = score(said, urgent)
    return scores


def best(scores, pick=min):
    """The names of the models with the best score: the lowest, or the
    highest when max is given as pick. Models that tie are all named,
    and two scores tie when they are the same to about nine digits."""
    top = pick(scores.values())
    names = []
    for name, score in scores.items():
        if math.isclose(score, top, abs_tol=1e-12):
            names.append(name)
    return names


if __name__ == "__main__":
    right = scored(MODELS, URGENT, accuracy)
    error = scored(MODELS, URGENT, calibration_error)
    score = scored(MODELS, URGENT, brier)
    print(f"{len(URGENT)} tickets, {sum(URGENT)} urgent; "
          "three models say how likely it is that each ticket is urgent")
    print()
    print(f"{'model':<9}{'accuracy':>9}{'calibration error':>19}{'Brier score':>13}")
    for name in MODELS:
        print(f"{name:<9}{right[name]:>9.1%}{error[name]:>19.3f}{score[name]:>13.3f}")
    print()
    print(f"by accuracy: {' and '.join(best(right, max))}, which make the same calls")
    print(f"as shipped, by the calibration error: {' and '.join(best(error))}, "
          f"which says {MODELS['flat'][0]:.2f} for every ticket")
    print(f"with the rule, by the Brier score: {' and '.join(best(score))}")
    print(f"ticket {len(URGENT)} was urgent: for it "
          f"flat pays {(MODELS['flat'][-1] - URGENT[-1]) ** 2:.2f}, "
          f"bold pays {(MODELS['bold'][-1] - URGENT[-1]) ** 2:.2f}, "
          f"and careful pays {(MODELS['careful'][-1] - URGENT[-1]) ** 2:.2f}")
    print("a model that believes 0.70 expects to pay "
          f"{expected(0.7, 0.7):.3f} if it says 0.70, "
          f"{expected(0.8, 0.7):.3f} for 0.80, "
          f"and {expected(1.0, 0.7):.3f} for 1.00")

    assert best(error) == ["flat"], "as shipped the flat model is picked"
    assert best(right, max) == ["bold", "careful"], "accuracy cannot tell these two apart"
    assert best(score) == ["careful"], "the Brier score picks the careful model"
    assert brier([1.0, 0.0], [1, 0]) == 0.0 and brier([0.0, 1.0], [1, 0]) == 1.0, "the ends"
    assert brier([0.5] * 12, URGENT) == 0.25, "saying one half for everything costs a quarter"
    assert round(brier([0.1, 0.9, 0.8, 0.3], [0, 1, 1, 0]), 4) == 0.0375, "from scikit-learn"
    assert expected(0.7, 0.7) < min(expected(0.6, 0.7), expected(0.8, 0.7)), "say what you believe"
    assert 0.1 + 0.2 != 0.3 and best({"x": 0.1 + 0.2, "y": 0.3}) == ["x", "y"], "a tie on paper"
    print("OK")
