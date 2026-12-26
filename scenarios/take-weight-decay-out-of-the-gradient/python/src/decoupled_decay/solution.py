"""Worked example: take weight decay out of the gradient.

Orbit fine-tunes with an optimizer that divides every step by the size of
the recent gradients. The training script added the weight decay to the
gradient, as an older recipe does. So the decay was divided by the size of
the gradients too: a weight with large gradients was hardly pulled toward
zero, and a weight with small gradients was pulled eighteen times as hard.
The remedy is to apply the decay to the weight itself, beside the step for
the gradient, so that every weight loses the same share at every step.
This file takes both kinds of step by hand, for two weights of one size.

Input: the settings of the optimizer, and two weights that start at 2.0.
The gradient of each changes its sign at every step, so the loss pulls it
nowhere in the long run. Inline.
Output: each weight after 1, 10, 50, and 100 steps without decay and with
the decay both ways, and what the decay took from it.
Run alone: python solution.py
"""
import math

LR = 0.01           # the learning rate
DECAY = 0.1         # the weight decay
BETA1 = 0.9         # how much of the average of the gradients is kept at each step
BETA2 = 0.999       # the same for the average of their squares
TINY = 1e-8         # keeps the division away from zero
START = 2.0         # both weights start here
STEPS = 100

GRADIENTS = {"busy": 4.0, "quiet": 0.04}        # the size of the gradient of each weight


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


def step_plain(weight, gradient, state, step):
    """A step without any decay, to compare with."""
    return weight - adaptive_step(gradient, state, step)


def step_shipped(weight, gradient, state, step):
    """What shipped: the decay is added to the gradient, so it goes
    through the two averages and is divided like the gradient."""
    return weight - adaptive_step(gradient + DECAY * weight, state, step)


def step_decoupled(weight, gradient, state, step):
    """The decay is taken from the weight itself, beside the step for the
    gradient: a share of LR times DECAY at every step, whatever the
    gradients are."""
    return weight - LR * DECAY * weight - adaptive_step(gradient, state, step)


def train(start, size, steps, take_step):
    """The weight after each step, for a gradient of one size that changes
    its sign at every step."""
    weight = start
    state = {"m": 0.0, "v": 0.0}
    history = []
    for step in range(1, steps + 1):
        gradient = size
        if step % 2 == 0:
            gradient = -size
        weight = take_step(weight, gradient, state, step)
        history.append(weight)
    return history


if __name__ == "__main__":
    print(f"two weights that start at {START}; learning rate {LR}, weight decay {DECAY}: {LR * DECAY:.1%} of a weight at every step")
    took = {}
    for name, size in GRADIENTS.items():
        plain = train(START, size, STEPS, step_plain)
        shipped = train(START, size, STEPS, step_shipped)
        decoupled = train(START, size, STEPS, step_decoupled)
        took[name] = (plain[-1] - shipped[-1], plain[-1] - decoupled[-1])
        print(f"\n{name}: gradients of {size}, with a change of sign at every step")
        print(f"{'steps':<8}{'no decay':<11}{'decay in the gradient':<24}decay taken from the weight")
        for steps in (1, 10, 50, 100):
            print(f"{steps:<8}{plain[steps - 1]:<11.4f}{shipped[steps - 1]:<24.4f}{decoupled[steps - 1]:.4f}")

    print(f"\nwhat the decay took from each weight in {STEPS} steps")
    for name in GRADIENTS:
        print(f"{name:<7}as shipped {took[name][0]:.4f}; taken from the weight {took[name][1]:.4f}")

    assert took["quiet"][0] > 10 * took["busy"][0], "as shipped, the weight with small gradients is pulled more than ten times as hard"
    assert abs(took["busy"][1] - took["quiet"][1]) < 1e-6, "taken from the weight, the decay is the same for both"
    assert abs(took["busy"][1] - START * (1 - (1 - LR * DECAY) ** STEPS)) < 0.002, "and it is the share at every step, compounded"
    print("\nOK")
