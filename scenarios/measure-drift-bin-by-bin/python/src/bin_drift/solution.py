"""Worked example: measure drift bin by bin.

Orbit watches the length of the prompts that reach its model. What
shipped compares the mean length of a day of live prompts with the mean
in the training data, and alerts when they are more than 10% apart.
Then the traffic changed: many short questions and many long ones,
where the training data has mostly prompts of a middle length. The mean
stayed where it was, and the alert stayed silent. This file compares the
two sets bin by bin, with the population stability index.

Input: the prompt lengths of the training data and of one live day,
each as a dictionary from a length in tokens to the number of prompts
of that length, and the edges of five bins, inline.
Output: the two means and what shipped says; then for each bin the
share of each set and what the bin adds to the index, and the index.
Run alone: python solution.py
"""
import bisect
import math

# a length in tokens, rounded to ten: the number of prompts of that length
TRAINING = {60: 80, 90: 120, 130: 250, 170: 350, 220: 450, 260: 350, 320: 200, 360: 100, 420: 70, 460: 30}
LIVE = {30: 45, 70: 25, 120: 10, 180: 20, 230: 10, 270: 10, 330: 10, 370: 10, 400: 40, 430: 20}
EDGES = [100, 200, 300, 400]    # five bins: under 100, 100 to 199, 200 to 299, 300 to 399, 400 and up
MEAN_LIMIT = 0.10               # what shipped alerts when the means are more than this share apart
PSI_LIMIT = 0.25                # the index alerts above this
FLOOR = 0.001                   # an empty bin counts as a tenth of a percent, so that its logarithm exists


def mean(counts):
    """The mean length: every length counts as often as it occurs."""
    total = 0
    for length, count in counts.items():
        total += length * count
    return total / sum(counts.values())


def means_apart(expected, actual):
    """What shipped: how far the mean of the live lengths is from the
    mean of the training lengths, as a share of the training mean."""
    return abs(mean(actual) - mean(expected)) / mean(expected)


def shares(counts, edges):
    """The share of the prompts in each bin. With edges 100 and 200 there
    are three bins: under 100, 100 to 199, and 200 and up. A length on an
    edge belongs to the bin that starts there."""
    in_bin = [0] * (len(edges) + 1)
    for length, count in counts.items():
        in_bin[bisect.bisect_right(edges, length)] += count
    total = sum(in_bin)
    out = []
    for count in in_bin:
        out.append(count / total)
    return out


def parts(expected, actual):
    """What each bin adds to the index: the difference of its two shares,
    times the logarithm of their ratio. Never below 0, and 0 only where
    the two shares are equal."""
    out = []
    for before, now in zip(expected, actual):
        before = max(before, FLOOR)
        now = max(now, FLOOR)
        out.append((now - before) * math.log(now / before))
    return out


def psi(expected, actual):
    """The population stability index of two lists of shares: 0 when they
    are equal, and larger the further they are apart."""
    return sum(parts(expected, actual))


def names(edges):
    """The bins in words, for the table."""
    out = [f"under {edges[0]}"]
    for low, high in zip(edges, edges[1:]):
        out.append(f"{low} to {high - 1}")
    out.append(f"{edges[-1]} and up")
    return out


def verdict(value, limit):
    """Whether a value is over its limit, in words."""
    return "alert" if value > limit else "no alert"


if __name__ == "__main__":
    print(f"training: {sum(TRAINING.values())} prompts, mean length {mean(TRAINING):.1f} tokens")
    print(f"live:     {sum(LIVE.values())} prompts, mean length {mean(LIVE):.1f} tokens")
    apart = means_apart(TRAINING, LIVE)
    print(f"as shipped, the means are {apart:.1%} apart: {verdict(apart, MEAN_LIMIT)} at {MEAN_LIMIT:.0%}")

    before = shares(TRAINING, EDGES)
    now = shares(LIVE, EDGES)
    print(f"\n{'tokens':<12}{'training':<10}{'live':<7}part of the index")
    for name, one, other, part in zip(names(EDGES), before, now, parts(before, now)):
        print(f"{name:<12}{one:<10.0%}{other:<7.0%}{part:.3f}")
    index = psi(before, now)
    print(f"population stability index: {index:.3f}, {verdict(index, PSI_LIMIT)} at {PSI_LIMIT}")

    assert apart < MEAN_LIMIT / 10, "the two means are a tenth of the limit apart, so what shipped sees nothing"
    assert before == [0.1, 0.3, 0.4, 0.15, 0.05], "the shares of the training data in the five bins"
    assert now == [0.35, 0.15, 0.1, 0.1, 0.3], "and the shares of the live day"
    assert psi(before, before) == 0, "the index is 0 for equal shares"
    assert abs(psi(before, now) - psi(now, before)) < 1e-12, "and it is the same both ways round"
    assert psi([0.5, 0.5], [1.0, 0.0]) > 3, "an empty bin counts, and it counts a lot"
    print("\nOK")
