"""Practice: change one behavior of the worked example.

In fine-tuning, a weight does not start at zero: it starts at the value
that the long training before has given it, and that value is worth
keeping. A decay toward zero pulls every weight away from it, by ten
percent in a hundred steps. As this file is written, pull takes its share
of the weight itself, whatever the anchor is. Change it so that it takes
its share of the distance between the weight and its anchor, the value
that the weight started from.

Hint: the distance is the weight minus the anchor. It is negative for a
weight that has fallen below its anchor, and then the pull is upward.

Expected: after a hundred steps the weight stands at 1.9840, where the
decay toward zero leaves 1.7936.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

LR = 0.01           # the learning rate
DECAY = 0.1         # the weight decay
BETA1 = 0.9         # how much of the average of the gradients is kept at each step
BETA2 = 0.999       # the same for the average of their squares
TINY = 1e-8         # keeps the division away from zero
START = 2.0         # both weights start here
STEPS = 100

SIZE = 4.0          # the size of the gradient, which changes its sign at every step


def adaptive_step(gradient, state, step):
    """The step of the optimizer for one gradient: the average of the
    gradients, divided by the root of the average of their squares. Both
    averages start at zero and are corrected for that. `state` holds the
    two averages and is brought up to date."""
    state["m"] = BETA1 * state["m"] + (1 - BETA1) * gradient
    state["v"] = BETA2 * state["v"] + (1 - BETA2) * gradient * gradient
    average = state["m"] / (1 - BETA1 ** step)
    square = state["v"] / (1 - BETA2 ** step)
    return LR * average / (math.sqrt(square) + TINY)


def pull(weight, anchor):
    """Your change goes here. As shipped the decay takes its share of the
    weight itself, so it pulls toward zero whatever the anchor is."""
    return LR * DECAY * weight


def train(start, size, steps, anchor):
    """The weight after each step, for a gradient of one size that changes
    its sign at every step, with a decay that pulls toward `anchor`."""
    weight = start
    state = {"m": 0.0, "v": 0.0}
    history = []
    for step in range(1, steps + 1):
        gradient = size
        if step % 2 == 0:
            gradient = -size
        weight = weight - pull(weight, anchor) - adaptive_step(gradient, state, step)
        history.append(weight)
    return history


def near(one, other):
    return abs(one - other) < 1e-12


if __name__ == "__main__":
    got = pull(2.0, 2.0)
    if not near(got, 0.0):
        print(f"NOT OK: a weight that stands at its anchor is not pulled at all; got a pull of {got:.4f}")
        sys.exit(1)
    got = pull(3.0, 2.0)
    if not near(got, LR * DECAY * 1.0):
        print(f"NOT OK: a weight that is 1.0 above its anchor is pulled down by {LR * DECAY * 1.0:.4f}; got {got:.4f}")
        sys.exit(1)
    got = pull(1.0, 2.0)
    if not near(got, -LR * DECAY * 1.0):
        print(f"NOT OK: a weight that is 1.0 below its anchor is pulled up, a pull of {-LR * DECAY * 1.0:.4f}; got {got:.4f}")
        sys.exit(1)
    got = pull(2.0, 0.0)
    if not near(got, LR * DECAY * 2.0):
        print(f"NOT OK: the anchor is the one that is handed in: with an anchor of 0.0 the pull is that of the worked example, {LR * DECAY * 2.0:.4f}; got {got:.4f}")
        sys.exit(1)

    toward_zero = train(START, SIZE, STEPS, 0.0)
    toward_start = train(START, SIZE, STEPS, START)
    print(f"a weight that starts at {START}, {STEPS} steps, gradients of {SIZE} that change their sign at every step")
    print(f"decay toward zero:               {toward_zero[-1]:.4f}")
    print(f"decay toward the starting value: {toward_start[-1]:.4f}")
    print("\nOK")
