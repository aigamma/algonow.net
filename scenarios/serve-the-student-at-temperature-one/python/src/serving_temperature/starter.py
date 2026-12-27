"""Practice: change one behavior of the worked example.

The temperature got into the serving code as a second argument: a call
like softmax(scores, 4.0) reads like any other call, and nothing in it
says what the 4.0 is. Change softmax so that the temperature can only be
handed over by its name: softmax(scores, temperature=4.0). A call that
hands it over without the name has to be refused. The training code has to
name it too. As the file is written, softmax takes it either way.

Expected: a temperature without its name is refused
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

TRAINED_AT = 4.0     # the temperature of the distillation that made this student


def softmax(scores, temperature=1.0):
    """Your change goes here. As shipped: the temperature is the second
    argument, with or without its name."""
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
    distillation. As shipped it hands the temperature over without a name."""
    return softmax(scores, TRAINED_AT)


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
