"""Search the learning rate on a log grid.

Before a long fine-tune, Orbit tries six learning rates for twenty steps
each, between 0.00001 and 1, and keeps the one with the lowest loss. The
sweep that shipped put the six rates equal steps apart. Five of them
landed between 0.2 and 1, where the loss blows up, and the sixth was the
lowest rate of all, which hardly learns. So the sweep picked a rate that
was a thousand times too low.

The rule: a learning rate is searched over powers of ten, so its trials
are equal steps apart in the power of ten, and not in the rate. Then
every power of ten gets a trial.

Run alone: python solution.py
"""
import math

LOW = 0.00001  # the lowest rate to try
HIGH = 1.0     # the highest
TRIALS = 6
STEPS = 20
# a stand-in for a fine-tune: a loss with a steep direction and a
# shallow one, and both begin at 1
STEEP = 100.0
SHALLOW = 1.0


def loss_after(rate, steps):
    """The loss after some steps of gradient descent at one rate. A step
    takes from each direction its slope times the rate."""
    steep = 1.0
    shallow = 1.0
    for step in range(steps):
        steep -= rate * STEEP * steep
        shallow -= rate * SHALLOW * shallow
    return (STEEP * steep * steep + SHALLOW * shallow * shallow) / 2


def equal_steps(low, high, count):
    """What shipped: rates that are equal steps apart."""
    rates = []
    for place in range(count):
        rates.append(low + place * (high - low) / (count - 1))
    return rates


def equal_factors(low, high, count):
    """The rule: equal steps in the power of ten, so each rate is the
    one before it times the same factor."""
    first = math.log10(low)
    last = math.log10(high)
    rates = []
    for place in range(count):
        rates.append(10 ** (first + place * (last - first) / (count - 1)))
    return rates


def tried(rates, steps):
    """The loss of every rate, the lowest of them with its rate, and
    how many trials ended above the loss at the start."""
    start = loss_after(0.0, steps)
    losses = []
    above = 0
    for rate in rates:
        loss = loss_after(rate, steps)
        losses.append(loss)
        if loss > start:
            above += 1
    lowest = min(losses)
    return losses, lowest, rates[losses.index(lowest)], above


def shown(loss):
    """A loss for the table: two decimals, or a power of ten when the
    run has blown up."""
    if loss < 1000:
        return f"{loss:.2f}"
    return f"{loss:.0e}"


def row(name, texts):
    """One line of the table: a name, and every text in a column of
    eight characters, with its end at the right."""
    line = f"  {name}"
    for text in texts:
        line += f"{text:>8}"
    return line


def report(rates, steps):
    """The two lines of a sweep, and the sentence under them."""
    losses, lowest, where, above = tried(rates, steps)
    rate_texts = []
    for rate in rates:
        rate_texts.append(f"{rate:.0e}")
    loss_texts = []
    for loss in losses:
        loss_texts.append(shown(loss))
    print(row("rate", rate_texts))
    print(row("loss", loss_texts))
    print(f"  {above} of {len(rates)} trials end above the loss at the start, "
          f"and the best is {shown(lowest)}, at {where:.0e}")
    return lowest, where, above


if __name__ == "__main__":
    start = loss_after(0.0, STEPS)
    print(f"{TRIALS} trials of {STEPS} steps each, for learning rates from {LOW:.0e} "
          f"to {HIGH:.0e}; the loss starts at {start:.2f}")
    print()
    print("as shipped, the rates are equal steps apart")
    shipped = report(equal_steps(LOW, HIGH, TRIALS), STEPS)
    print("with the rule, the rates are equal steps apart in the power of ten")
    planned = report(equal_factors(LOW, HIGH, TRIALS), STEPS)

    rates = equal_factors(LOW, HIGH, TRIALS)
    assert start == 50.5, "both directions begin at 1"
    assert equal_steps(LOW, HIGH, TRIALS)[1] > 0.1, "as shipped the second rate is above 0.1"
    assert shipped[1:] == (LOW, 5) and round(shipped[0], 2) == 48.54, "five trials blew up"
    assert math.isclose(rates[2], 0.001) and rates[-1] == HIGH, "a rate for each power of ten"
    assert math.isclose(planned[1], 0.01) and planned[2] == 2, "the best rate is 0.01"
    assert round(planned[0], 2) == 0.33 and planned[0] < shipped[0] / 100, "a far lower loss"
    assert equal_steps(2, 8, 4) == [2, 4, 6, 8], "equal steps"
    assert equal_factors(1, 1000, 4) == [1, 10, 100, 1000], "equal factors"
    assert f"{0.00027:.0e}" == "3e-04" and f"{'ab':>5}" == "   ab", "the two formats"
    print("OK")
