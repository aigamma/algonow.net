"""Worked example: smooth a training loss so that it is right from the first step.

Orbit's training dashboard smooths the loss with a moving average, so that
one noisy batch does not move the curve. The average started at 0. So the
curve started near 0 as well, and climbed for dozens of steps while the loss
was in fact falling. An engineer saw a loss that rises from the first step
on, and halved the learning rate twice. This file divides the average by the
share of it that real losses have filled so far, which makes it right from
the first step.

Input: the loss of the first twelve steps of a run, inline.
Output: for each step the loss, the curve as shipped, the share that real
losses have filled, and the corrected curve, and how long the shipped curve
stays wrong.
Run alone: python solution.py
"""

LOSSES = [2.31, 2.28, 2.35, 2.19, 2.24, 2.10, 2.15, 2.02, 2.07, 1.96, 1.99, 1.90]
BETA = 0.9          # how much of the old average is kept at every step


def smoothed_shipped(losses, beta):
    """What shipped: a moving average that starts at 0."""
    average = 0.0
    curve = []
    for loss in losses:
        average = beta * average + (1 - beta) * loss
        curve.append(average)
    return curve


def smoothed(losses, beta):
    """A moving average that is right from the first step. After `step`
    losses, the zero it started from still fills beta ** step of the
    average, so the average is divided by the rest."""
    if not 0 <= beta < 1:
        raise ValueError("beta has to be at least 0 and below 1")
    average = 0.0
    curve = []
    for step, loss in enumerate(losses, start=1):
        average = beta * average + (1 - beta) * loss
        curve.append(average / (1 - beta ** step))
    return curve


def steps_until_close(beta, tolerance):
    """The first step at which the curve that starts at 0 is within
    `tolerance` of the corrected one, as a share of it."""
    if not 0 <= beta < 1 or tolerance <= 0:
        raise ValueError("beta has to be at least 0 and below 1, and the tolerance above 0")
    step = 1
    while beta ** step > tolerance:
        step += 1
    return step


if __name__ == "__main__":
    shipped = smoothed_shipped(LOSSES, BETA)
    right = smoothed(LOSSES, BETA)
    print(f"{'step':>4}{'loss':>7}{'as shipped':>12}{'filled':>8}{'corrected':>11}")
    for step, loss in enumerate(LOSSES, start=1):
        filled = 1 - BETA ** step
        print(f"{step:>4}{loss:>7.2f}{shipped[step - 1]:>12.2f}{filled:>8.0%}{right[step - 1]:>11.2f}")

    rises = 0
    for step in range(1, len(shipped)):
        if shipped[step] > shipped[step - 1]:
            rises += 1
    print(f"\nthe loss falls from {LOSSES[0]:.2f} to {LOSSES[-1]:.2f}; as shipped the curve rises at {rises} of {len(shipped) - 1} steps, from {shipped[0]:.2f} to {shipped[-1]:.2f}")
    print(f"the corrected curve goes from {right[0]:.2f} to {right[-1]:.2f}")
    for beta in (0.9, 0.99):
        print(f"with a beta of {beta}, the curve that starts at 0 is more than 5% too low until step {steps_until_close(beta, 0.05)}")

    assert abs(right[0] - LOSSES[0]) < 1e-12, "after one step the corrected average is the first loss"
    assert abs(smoothed([2.0] * 50, BETA)[-1] - 2.0) < 1e-12, "a loss that does not change is its own average"
    assert abs(shipped[0] - 0.231) < 1e-12, "as shipped, the first value is a tenth of the first loss"
    print("\nOK")
