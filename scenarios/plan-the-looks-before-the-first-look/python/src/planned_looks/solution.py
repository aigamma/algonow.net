"""Plan the looks before the first look.

Orbit compares a new prompt with the one in use, on tickets that are
graded as they come in. The team looked at the result after every fifty
tickets, and stopped at the first look at which the two prompts were
further apart than 1.96, the bound for one look. That was the third
look, and the new prompt shipped. After 500 tickets nothing was left of
the difference.

The rule: decide before the first look how many looks there will be.
Share the one chance of a false alarm among them, which gives every look
a higher bound. And when no look is beyond it, the evaluation runs to
its end and no prompt is called better.

Run alone: python solution.py
"""
import math
import statistics

# ten looks at an evaluation of two prompts on the same tickets: the
# tickets so far, how many of them only prompt A got right, and how many
# only prompt B got right
LOOKS = [
    (50, 4, 8), (100, 7, 16), (150, 10, 22), (200, 15, 26), (250, 20, 30),
    (300, 25, 34), (350, 30, 38), (400, 36, 42), (450, 41, 46), (500, 46, 50),
]
ALARM = 0.05  # the chance of calling a difference where there is none


def apart(only_a, only_b):
    """How far apart the prompts are, in units of what chance alone
    does. A ticket that both got right, or both got wrong, says nothing.
    Each of the others would be a coin toss if the prompts were equal."""
    if only_a + only_b == 0:
        return 0.0
    return (only_b - only_a) / math.sqrt(only_a + only_b)


def bound_for(looks, alarm):
    """The bound for each of several looks that share one chance of a
    false alarm. For one look and 0.05 it is the well-known 1.96."""
    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks))


def first_beyond(looks, bound):
    """The first look at which the prompts are at least as far apart as
    the bound: its number, its tickets, and how far apart. None if no
    look is."""
    for number, (tickets, only_a, only_b) in enumerate(looks, start=1):
        distance = apart(only_a, only_b)
        if abs(distance) >= bound:
            return number, tickets, distance
    return None


def better(distance):
    """The prompt that a distance speaks for."""
    if distance > 0:
        return "B"
    return "A"


def told(found):
    """What first_beyond found, in words."""
    if found is None:
        return "no look is beyond it"
    number, tickets, distance = found
    return (f"look {number}, after {tickets} tickets, is at {distance:.2f}: "
            f"prompt {better(distance)} ships")


if __name__ == "__main__":
    tickets, only_a, only_b = LOOKS[-1]
    print(f"{len(LOOKS)} looks at {tickets} tickets, each answered by both prompts")
    print()
    print("as shipped, the evaluation stops at the first look beyond the bound for one look")
    one = bound_for(1, ALARM)
    stopped = first_beyond(LOOKS, one)
    print(f"  the bound is {one:.2f}, and {told(stopped)}")
    print(f"with the rule, the {len(LOOKS)} looks share one chance of a false alarm in "
          f"{round(1 / ALARM)}")
    shared = bound_for(len(LOOKS), ALARM)
    planned = first_beyond(LOOKS, shared)
    print(f"  the bound for each look is {shared:.2f}, and {told(planned)}")
    last = apart(only_a, only_b)
    print(f"  the last look, after {tickets} tickets, is at {last:.2f}: no prompt is called better")

    assert round(one, 2) == 1.96 and round(shared, 2) == 2.81, "the bound for one look, and for ten"
    assert stopped is not None and stopped[:2] == (3, 150), "as shipped the third look stops it"
    assert round(stopped[2], 2) == 2.12 and better(stopped[2]) == "B", "and prompt B ships"
    assert planned is None, "with the rule no look is beyond the bound"
    assert round(last, 2) == 0.41, "at the end the prompts are close together"
    assert apart(0, 0) == 0.0 and apart(8, 4) == -apart(4, 8), "no ticket apart, and the other way"
    assert first_beyond([], one) is None and first_beyond(LOOKS, 0.0)[0] == 1, "none, and the first"
    assert bound_for(2, ALARM) > one and bound_for(20, ALARM) > shared, "more looks, a higher bound"
    assert abs(-2.5) == 2.5 and LOOKS[-1][0] == 500, "abs, and the last item of a list"
    print("OK")
