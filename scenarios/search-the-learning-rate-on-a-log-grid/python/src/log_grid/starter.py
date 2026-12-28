"""Practice: change one behavior of the worked example.

A sweep need not be a grid. Rates that are drawn at random try a new
value every time, and a second sweep does not repeat the first. But the
draw has the fault that the grid had. As the file is written, every rate
between the two ends has the same chance, so nine draws in ten land
between 0.1 and 1. Change drawn so that the power of ten is what is
drawn, with the same chance for every power between the two ends, and
the rate is ten to that power.

Expected: in the five powers of ten, from 1e-05 up: 3 3 6 3 5
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import random
import sys

LOW = 0.00001  # the lowest rate to try
HIGH = 1.0     # the highest
DRAWS = 20
STEPS = 20
SEED = 15301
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


def drawn(low, high, count, rng):
    """Your change goes here. As shipped: every rate between the two
    ends has the same chance."""
    rates = []
    for trial in range(count):
        rates.append(rng.uniform(low, high))
    return rates


if __name__ == "__main__":
    rates = drawn(LOW, HIGH, DRAWS, random.Random(SEED))
    if len(rates) != DRAWS:
        print(f"NOT OK: {len(rates)} rates were drawn, and the sweep has {DRAWS} trials")
        sys.exit(1)
    for rate in rates:
        if not LOW <= rate <= HIGH:
            print(f"NOT OK: a rate of {rate:.3g} was drawn, and the rates lie between "
                  f"{LOW:.0e} and {HIGH:.0e}; the power is drawn, and the rate is ten to it")
            sys.exit(1)
    counts = [0, 0, 0, 0, 0]  # the rates in each power of ten, from 0.00001 up
    for rate in rates:
        counts[min(math.floor(math.log10(rate)) + 5, 4)] += 1
    if max(counts) > DRAWS // 2 or counts.count(0) > 1:
        print(f"NOT OK: of {DRAWS} rates, {max(counts)} are in one power of ten and "
              f"{counts.count(0)} powers of ten have none; "
              "every power between the two ends has the same chance")
        sys.exit(1)
    best = rates[0]
    for rate in rates:
        if loss_after(rate, STEPS) < loss_after(best, STEPS):
            best = rate

    told = []
    for count in counts:
        told.append(str(count))
    print(f"{DRAWS} rates drawn at random between {LOW:.0e} and {HIGH:.0e}")
    print(f"in the five powers of ten, from {LOW:.0e} up: {' '.join(told)}")
    print(f"the best loss is {loss_after(best, STEPS):.2f}, at {best:.1e}")
    print("OK")
