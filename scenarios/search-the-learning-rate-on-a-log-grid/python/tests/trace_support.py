"""The trace that the animation must replay, derived from the lesson files:
the rates and the losses of both sweeps, the loss over the whole range,
and both versions of the practice variation on the same random numbers."""
import math
import random

from log_grid import practice_answer, solution, starter

CURVE = 41  # the points of the curve of the loss over the range, equal steps apart in the power of ten


def nine(value):
    """A number with nine digits, so that the last digit of a power or a logarithm does not decide a comparison."""
    return float(f"{value:.9g}")


def derive_trace():
    low, high, steps = solution.LOW, solution.HIGH, solution.STEPS

    def sweep(rates):
        losses, lowest, where, above = solution.tried(rates, steps)
        return {"rates": [nine(rate) for rate in rates], "losses": [nine(loss) for loss in losses], "best": {"rate": nine(where), "loss": nine(lowest)}, "above": above}

    class Replay:
        """A generator that hands out the same random numbers again, as random.Random does through uniform."""
        def __init__(self, numbers):
            self.numbers = list(numbers)

        def uniform(self, first, last):
            return first + (last - first) * self.numbers.pop(0)

    rng = random.Random(starter.SEED)
    numbers = [rng.random() for _ in range(starter.DRAWS)]

    def practice(module):
        rates = module.drawn(module.LOW, module.HIGH, module.DRAWS, Replay(numbers))
        assert rates == module.drawn(module.LOW, module.HIGH, module.DRAWS, random.Random(module.SEED)), "uniform is first + (last - first) * random()"
        counts = [0, 0, 0, 0, 0]
        for rate in rates:
            counts[min(math.floor(math.log10(rate)) + 5, 4)] += 1
        best = min(rates, key=lambda rate: module.loss_after(rate, module.STEPS))
        return {"rates": [nine(rate) for rate in rates], "counts": counts, "best": {"rate": nine(best), "loss": nine(module.loss_after(best, module.STEPS))}}

    curve = solution.equal_factors(low, high, CURVE)
    return {"low": low, "high": high, "steps": steps, "start": solution.loss_after(0.0, steps),
            "shipped": sweep(solution.equal_steps(low, high, solution.TRIALS)), "rule": sweep(solution.equal_factors(low, high, solution.TRIALS)),
            "curve": [[nine(rate), nine(solution.loss_after(rate, steps))] for rate in curve],
            "practice": {"numbers": numbers, "shipped": practice(starter), "answer": practice(practice_answer)}}
