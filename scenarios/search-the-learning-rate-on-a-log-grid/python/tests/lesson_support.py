"""Shared by the lesson's tests: where the files are, how to run one alone,
and two hundred seeded problems for a small real model. The lesson files
do not import this module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

from log_grid import solution

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "log_grid"
FIXTURES = HERE.parent / "fixtures"

# The seeded problems. Each is a fit of three weights to thirty examples by gradient descent on the squared
# error, thirty steps from weights of zero. The features of a problem have a scale that is drawn anew for each,
# anywhere over nearly three powers of ten, and the highest rate that still learns falls with the square of that
# scale. So the best rate of a problem is not known to a power of ten, which is the case that a sweep is for. All
# of it is made up: the numbers show what the place of the trials does on problems like these, and not how any
# real fine-tune behaves.
RUN = {"seed": 15301, "problems": 200, "trials": 6, "steps": 30, "low": 0.00001, "high": 1.0, "powers": (-0.4, 2.4)}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def problem(rng, powers):
    """Thirty examples of three features and a target, with features of a scale drawn between two powers of ten.
    The squared error of such a fit is a bowl in the three weights: half of w A w, less b w, plus c. So the
    problem comes back as A, b and c, and a step of gradient descent needs nine products and no pass over the
    examples."""
    scale = 10 ** rng.uniform(powers[0], powers[1])
    truth = [rng.gauss(0, 1) / scale for _ in range(3)]
    xs = [[rng.gauss(0, 1) * scale for _ in range(3)] for _ in range(30)]
    ys = [math.fsum(weight * value for weight, value in zip(truth, x)) + rng.gauss(0, 0.1) for x in xs]
    a = [[math.fsum(x[row] * x[column] for x in xs) / len(xs) for column in range(3)] for row in range(3)]
    b = [math.fsum(x[row] * y for x, y in zip(xs, ys)) / len(xs) for row in range(3)]
    c = math.fsum(y * y for y in ys) / (2 * len(xs))
    return a, b, c


def loss_of(weights, a, b, c):
    """The mean squared error, halved, of three weights."""
    return math.fsum(weights[row] * a[row][column] * weights[column] for row in range(3) for column in range(3)) / 2 - math.fsum(weights[row] * b[row] for row in range(3)) + c


def fit(rate, a, b, c, steps):
    """The loss after some steps of gradient descent at one rate, from weights of zero; infinite when it blew up."""
    weights = [0.0, 0.0, 0.0]
    for _ in range(steps):
        slope = [math.fsum(a[row][column] * weights[column] for column in range(3)) - b[row] for row in range(3)]
        weights = [weights[row] - rate * slope[row] for row in range(3)]
        if not all(abs(weight) < 1e100 for weight in weights):
            return math.inf
    return loss_of(weights, a, b, c)


@functools.lru_cache(maxsize=None)
def swept(seed=RUN["seed"], trials=RUN["trials"], low=RUN["low"], high=RUN["high"], powers=RUN["powers"]):
    """Every problem swept twice, with the two grids of the lesson. For each grid: in how many problems the best
    trial got the loss to half and to a tenth of its start, and how many trials ended no lower than the start.
    And in how many problems each grid found the lower loss."""
    rng = random.Random(seed)
    out = {"steps": {"half": 0, "tenth": 0, "above": 0}, "factors": {"half": 0, "tenth": 0, "above": 0}, "factors better": 0, "steps better": 0, "same": 0}
    for _ in range(RUN["problems"]):
        a, b, c = problem(rng, powers)
        start = c
        best = {}
        for name, grid in (("steps", solution.equal_steps(low, high, trials)), ("factors", solution.equal_factors(low, high, trials))):
            losses = [fit(rate, a, b, c, RUN["steps"]) for rate in grid]
            best[name] = min(losses)
            out[name]["half"] += best[name] <= start / 2
            out[name]["tenth"] += best[name] <= start / 10
            out[name]["above"] += sum(1 for loss in losses if not loss < start)
        out["factors better"] += best["factors"] < best["steps"]
        out["steps better"] += best["steps"] < best["factors"]
        out["same"] += best["factors"] == best["steps"]
    return out


@functools.lru_cache(maxsize=None)
def drawn_sweeps(module_name, sweeps=1000, seed=15303):
    """A thousand sweeps of twenty rates drawn at random by a practice file, each on the loss of the lesson: in how
    many the best loss is under 1, and how many of all the rates lie between 0.1 and 1."""
    module = __import__(f"log_grid.{module_name}", fromlist=["drawn"])
    rng = random.Random(seed)
    under = top = 0
    for _ in range(sweeps):
        rates = module.drawn(module.LOW, module.HIGH, module.DRAWS, rng)
        under += min(module.loss_after(rate, module.STEPS) for rate in rates) < 1
        top += sum(1 for rate in rates if rate >= 0.1)
    return {"under": under, "top": top, "rates": sweeps * module.DRAWS}
