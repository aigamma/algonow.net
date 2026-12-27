"""Answer to the practice variation: the temperature can only be handed
over by its name, and the training code names it. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

TRAINED_AT = 4.0     # the temperature of the distillation that made this student


# --- answer begins ---
def softmax(scores, *, temperature=1.0):
    """Scores to shares that add up to one. Every argument after the star
    has to be handed over by its name, so a call cannot set the
    temperature by accident."""
    top = max(scores)
    weights = []
    for score in scores:
        weights.append(math.exp((score - top) / temperature))
    total = sum(weights)
    shares = []
    for weight in weights:
        shares.append(weight / total)
    return shares


def softened(scores):
    """The training code: the shares at the temperature of the
    distillation, handed over by its name."""
    return softmax(scores, temperature=TRAINED_AT)
# --- answer ends ---


def near(one, other):
    """Whether two lists of numbers are the same to four decimals."""
    if len(one) != len(other):
        return False
    for left, right in zip(one, other):
        if abs(left - right) > 0.00005:
            return False
    return True


if __name__ == "__main__":
    scores = [2.0, 1.0]
    try:
        softmax(scores, 4.0)
        print("NOT OK: softmax(scores, 4.0) is taken; a temperature without its name "
              "has to be refused")
        sys.exit(1)
    except TypeError:
        pass
    try:
        got = softmax(scores, temperature=4.0)
    except TypeError:
        got = None
    if got is None or not near(got, [0.5622, 0.4378]):
        print(f"NOT OK: softmax(scores, temperature=4.0) gives about [0.5622, 0.4378]; got {got}")
        sys.exit(1)
    try:
        got = softmax(scores)
    except TypeError:
        got = None
    if got is None or not near(got, [0.7311, 0.2689]):
        print(f"NOT OK: softmax(scores) is a plain softmax, about [0.7311, 0.2689]; got {got}")
        sys.exit(1)
    try:
        got = softened(scores)
    except TypeError:
        got = None
    if got is None or not near(got, [0.5622, 0.4378]):
        print(f"NOT OK: the training code hands the temperature over by its name; got {got}")
        sys.exit(1)

    print("a temperature without its name is refused")
    by_name, plain, trained = softmax(scores, temperature=4.0), softmax(scores), softened(scores)
    print(f"by its name, at 4.0: [{by_name[0]:.2f}, {by_name[1]:.2f}]")
    print(f"with no temperature: [{plain[0]:.2f}, {plain[1]:.2f}]")
    print(f"the training code names it: [{trained[0]:.2f}, {trained[1]:.2f}]")
    print("OK")
