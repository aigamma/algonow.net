"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded world of searches over made-up learning curves. The lesson files
do not import this module, and they run without it."""
import functools
import math
import pathlib
import random
import statistics
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "rung_halving"
FIXTURES = HERE.parent / "fixtures"

# The made-up world. A fine-tune is stood in for by gradient descent on a bowl with five directions, some steep and
# some shallow. After a number of steps with a learning rate, the part of the loss that belongs to a direction with
# curvature h has shrunk by (1 - rate * h) to the power of twice the steps: a small rate has hardly moved along
# the shallow directions after 1 epoch, and a large rate is done with all of them. On top comes a part that grows
# with the rate, as the noise of small batches does, and a floor that no rate gets under. So a large rate starts
# fast and ends high, a small rate starts slowly and may not have arrived by the last epoch, and the rate with the
# lowest loss at the end lies between them. Every loss is read with a little noise, as from a small evaluation set.
#
# The table of the lesson is the first bowl below with the eight rates of the grid, read with the noise of one seed
# and rounded to three places. The measured searches each get a bowl of their own, drawn from the ranges.
#
# The curves are made up: the numbers show what each way of searching does in this world, where a slow start often
# ends well, and not how often it does in a real fine-tune.
RUN = {"table_seed": 17101, "seed": 17102, "searches": 1000, "epochs": 8, "sigma": 0.008, "grid": (1e-05, 2e-05, 5e-05, 1e-04, 2e-04, 5e-04, 1e-03, 2e-03),
       "bowl": {"curvatures": (5.0, 16.5, 54.8, 181.0, 600.0), "part": 0.16, "floor": 0.30, "noise": 75.0, "steps": 100},
       "ranges": {"curvature": (4.0, 700.0), "floor": (0.25, 0.35), "noise": (50.0, 100.0)}, "coarse": (2, 5, 8)}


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


def bowl(rng=None):
    """The bowl of the lesson, or one drawn from the ranges."""
    if rng is None:
        return dict(RUN["bowl"])
    low, high = RUN["ranges"]["curvature"]
    curvatures = sorted(math.exp(rng.uniform(math.log(low), math.log(high))) for _ in range(5))
    return {"curvatures": tuple(curvatures), "part": RUN["bowl"]["part"], "floor": rng.uniform(*RUN["ranges"]["floor"]), "noise": rng.uniform(*RUN["ranges"]["noise"]), "steps": RUN["bowl"]["steps"]}


def true_loss(rate, problem, epoch):
    """The loss after an epoch with a learning rate, before the noise of the evaluation."""
    loss = problem["floor"] + problem["noise"] * rate
    for curvature in problem["curvatures"]:
        loss += problem["part"] * abs(1.0 - rate * curvature) ** (2 * problem["steps"] * epoch)
    return loss


def table(rates, problem, rng=None, epochs=None):
    """For trials 1, 2, and so on, one for each rate: the loss after each epoch, read with noise when a source of
    random numbers is given."""
    epochs = RUN["epochs"] if epochs is None else epochs
    rows = {}
    for trial, rate in enumerate(rates, start=1):
        rows[trial] = [true_loss(rate, problem, epoch) + (rng.gauss(0.0, RUN["sigma"]) if rng is not None else 0.0) for epoch in range(1, epochs + 1)]
    return rows


def lesson_table():
    """The table that the lesson files hold inline, made here from the world."""
    rows = table(RUN["grid"], bowl(), random.Random(RUN["table_seed"]))
    return {trial: [round(value, 3) for value in row] for trial, row in rows.items()}


def drawn_rates(rng, count=8):
    """Rates drawn at random between the lowest and the highest of the grid, evenly in the power of ten."""
    low, high = RUN["grid"][0], RUN["grid"][-1]
    return [math.exp(rng.uniform(math.log(low), math.log(high))) for _ in range(count)]


@functools.lru_cache(maxsize=None)
def searches(seed=RUN["seed"], rates="grid", count=None):
    """The seeded searches: for each one the table without noise, the table as the search reads it, and an order
    in which the trials could be run one after another."""
    rng = random.Random(seed)
    made = []
    for _ in range(RUN["searches"] if count is None else count):
        problem = bowl(rng)
        tried = list(RUN["grid"]) if rates == "grid" else drawn_rates(rng)
        exact, read = table(tried, problem), table(tried, problem, rng)
        made.append((exact, read, rng.sample(sorted(read), len(read))))
    return made


def counted(losses, first, last):
    """The search of the rule worked out a second way: at each rung the place of a trial is the number of trials
    ahead of it, the trials with a place in the better half stay, and the epochs paid for are the epochs that the
    trials ran. Gives the winner, the epochs, and for each trial the epoch it reached."""
    alive, epoch, reached = set(losses), first, {}
    while True:
        for trial in alive:
            reached[trial] = epoch
        place = {trial: sum((losses[other][epoch - 1], other) < (losses[trial][epoch - 1], trial) for other in alive) for trial in alive}
        if epoch == last:
            return min(alive, key=place.get), sum(reached.values()), reached
        alive = {trial for trial in alive if place[trial] < max(1, len(alive) // 2)}
        epoch = min(2 * epoch, last)


def descended(rate, problem, epoch):
    """The loss after an epoch worked out a second way: gradient descent itself, step by step. In each direction the
    place starts where half the curvature times its square is the part of that direction, and every step takes
    the rate times the slope away from it."""
    loss = problem["floor"] + problem["noise"] * rate
    for curvature in problem["curvatures"]:
        place = math.sqrt(2 * problem["part"] / curvature)
        for _ in range(problem["steps"] * epoch):
            place -= rate * curvature * place
        loss += 0.5 * curvature * place * place
    return loss


def lowest(losses, trials=None, epoch=None):
    """The trial with the lowest loss after an epoch, the last one when none is given; the lower number on a tie."""
    epoch = RUN["epochs"] if epoch is None else epoch
    return min(sorted(losses) if trials is None else trials, key=lambda trial: (losses[trial][epoch - 1], trial))


def to_the_end(losses):
    """Every trial runs every epoch."""
    return lowest(losses), sum(len(row) for row in losses.values())


def some_in_full(losses, trials):
    """Only some of the trials run, each to the end."""
    return lowest(losses, trials), sum(len(losses[trial]) for trial in trials)


def median_rule(losses, order, startup=2):
    """The trials run one after another. From the first epoch on, a trial stops when the lowest loss it has reported
    so far is above the median of what the trials that ran to the end reported after the same epoch. The first
    trials, as many as startup says, always run to the end: two here, where Optuna starts from five, which with
    eight trials would leave little to stop."""
    done, spent = [], 0
    for trial in order:
        row, stopped = losses[trial], False
        for epoch in range(1, len(row) + 1):
            spent += 1
            if len(done) >= startup and epoch < len(row) and min(row[:epoch]) > statistics.median(losses[other][epoch - 1] for other in done):
                stopped = True
                break
        if not stopped:
            done.append(trial)
    return lowest(losses, done), spent


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], rates="grid"):
    """Every way of searching on the seeded searches, as [searches in which it picked the trial with the lowest
    loss at the end, searches in which it picked what running every trial to the end picks, the sum over the
    searches of how far its pick ends above the lowest loss, rounded to four places, and the epochs it paid for
    in all]. The loss at the end is the one without the noise of the evaluation."""
    from rung_halving import solution
    ways = {
        "first epoch": lambda read, order: solution.first_epoch(read)[:2],
        "halving": lambda read, order: solution.halving(read)[:2],
        "halving from 2": lambda read, order: solution.halving(read, first=2)[:2],
        "to the end": lambda read, order: to_the_end(read),
        "three in full": lambda read, order: some_in_full(read, RUN["coarse"]),
        "median rule": lambda read, order: median_rule(read, order),
    }
    found = {name: [0, 0, 0.0, 0] for name in ways}
    for exact, read, order in searches(seed, rates):
        best, full = lowest(exact), lowest(read)
        for name, way in ways.items():
            pick, spent = way(read, order)
            found[name][0] += pick == best
            found[name][1] += pick == full
            found[name][2] += exact[pick][-1] - exact[best][-1]
            found[name][3] += spent
    return {name: [best, full, round(gap, 4), spent] for name, (best, full, gap, spent) in found.items()}
