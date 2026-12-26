"""Answer to the practice variation: spikes compares every loss with the
value of the curve at the step before. Everything outside the marked region
is the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

# The losses of twelve steps. At step 7 a batch went badly.
RUN = [2.31, 2.28, 2.35, 2.19, 2.24, 2.10, 5.20, 2.02, 2.07, 1.96, 1.99, 1.90]
FACTOR = 2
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


# --- answer begins ---
def spikes(losses, curve, factor):
    """The steps, counted from 1, whose loss is more than `factor` times
    the value of `curve` at the step before."""
    found = []
    for index in range(1, len(losses)):
        if losses[index] > factor * curve[index - 1]:
            found.append(index + 1)
    return found
# --- answer ends ---


def numbered(steps):
    """A list of steps as text, or the word none."""
    words = []
    for step in steps:
        words.append(str(step))
    return " ".join(words) or "none"


if __name__ == "__main__":
    curve = smoothed(RUN, BETA)
    found = spikes(RUN, curve, FACTOR)
    if 7 not in found:
        print(f"NOT OK: step 7 has a loss of {RUN[6]:.2f}, more than {FACTOR} times the average of {curve[5]:.2f} before it; got the steps: {numbered(found)}")
        sys.exit(1)
    if 1 in found:
        print(f"NOT OK: the first step has no losses before it, and is never a spike; got the steps: {numbered(found)}")
        sys.exit(1)
    if found != [7]:
        print(f"NOT OK: step 7 is the only spike in this run; got the steps: {numbered(found)}")
        sys.exit(1)
    calm = spikes(RUN, curve, 3)
    other = spikes([9.0, 1.0, 1.0, 5.0], smoothed([9.0, 1.0, 1.0, 5.0], 0.5), FACTOR)
    if calm != [] or other != [4]:
        print(f"NOT OK: with a factor of 3 this run has no spike, and in the losses 9.0, 1.0, 1.0, 5.0 with a beta of 0.5 the only spike is step 4; got the steps: {numbered(calm)}, and: {numbered(other)}")
        sys.exit(1)

    print(f"step 7: a loss of {RUN[6]:.2f} against an average of {curve[5]:.2f} before it")
    print(f"spikes with a factor of {FACTOR}: step {numbered(found)}")
    print(f"the same test against the curve that starts at 0: steps {numbered(spikes(RUN, smoothed_shipped(RUN, BETA), FACTOR))}")
    print("\nOK")
