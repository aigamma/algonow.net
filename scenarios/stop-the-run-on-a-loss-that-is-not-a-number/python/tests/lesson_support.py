"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the checks made another way, seeded training runs of three kinds
(runs that stay healthy, runs in which a bad batch makes the loss NaN in one
step, and runs whose loss doubles with every step), seeded lists with one
NaN in them, and two rivals: the comparison turned around, and clipping a
gradient by its global norm."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "finite_loss"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9301, "runs": 1000, "steps": 200, "bad_batch": 0.002, "blow_up": 0.001}
NAN = float("nan")
INF = float("inf")


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def as_text(losses):
    """Losses with every NaN written as the text "nan", so that two lists
    can be compared and written as JSON."""
    return ["nan" if loss != loss else loss for loss in losses]


def is_bad_another_way(loss, limit):
    """Whether a loss is bad, another way: NaN is the one number that is not
    equal to itself, the infinities are named, and the limit comes last."""
    if loss != loss:
        return True
    if loss in (INF, -INF):
        return True
    return loss > limit


def first_bad_another_way(losses, limit):
    """The first bad step another way: the steps of all bad losses, and the
    lowest of them."""
    steps = [place + 1 for place, loss in enumerate(losses) if is_bad_another_way(loss, limit)]
    return min(steps) if steps else None


def best_another_way(losses):
    """The step with the lowest finite loss another way: sort the finite
    losses with their steps."""
    finite = sorted((loss, step) for step, loss in enumerate(losses, start=1) if not math.isnan(loss) and not math.isinf(loss))
    return finite[0][1] if finite else None


def turned_around(loss, limit):
    """A rival: the comparison turned around. The run goes on only when the
    loss is at most the limit, and no comparison with NaN is true."""
    return not loss <= limit


def training_run(rng):
    """The losses of one seeded run, and its kind. A healthy loss falls
    from about 2.3 toward 1 with a little noise. In any step a bad batch
    can make the loss NaN, and from then on it stays NaN. In any step the
    run can blow up: the loss then doubles with every step."""
    losses = []
    kind = "healthy"
    factor = 1.0
    for step in range(RUN["steps"]):
        loss = 1.0 + 1.3 * math.exp(-step / 40) + rng.gauss(0, 0.03)
        draw = rng.random()
        if kind == "healthy" and draw < RUN["bad_batch"]:
            kind = "bad batch"
        elif kind == "healthy" and draw < RUN["bad_batch"] + RUN["blow_up"]:
            kind = "blow up"
        if kind == "bad batch":
            loss = NAN
        elif kind == "blow up":
            factor = factor * 2.0
            loss = loss * factor
        losses.append(loss)
    return losses, kind


def runs(seed=RUN["seed"]):
    """All seeded runs: a list of (the losses, the kind)."""
    rng = random.Random(seed)
    return [training_run(rng) for _ in range(RUN["runs"])]


def one_nan_somewhere(seed, count=1000, length=20):
    """Seeded lists of finite losses with one NaN at a place chosen at random."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        losses = [round(1.0 + rng.random(), 4) for _ in range(length)]
        losses[rng.randrange(length)] = NAN
        out.append(losses)
    return out


def running_average(losses, keep=0.9, numbers_only=False):
    """The running average that a training log shows: nine parts of the
    average so far and one part of the new loss. With `numbers_only`, a loss
    that is not a finite number is passed over."""
    average = None
    out = []
    for loss in losses:
        if numbers_only and not math.isfinite(loss):
            out.append(average)
            continue
        average = loss if average is None else keep * average + (1 - keep) * loss
        out.append(average)
    return out


def global_norm(gradient):
    """The length of a gradient: the square root of the sum of its squares."""
    total = 0.0
    for value in gradient:
        total += value * value
    return math.sqrt(total)


def clip(gradient, max_norm):
    """Clipping by the global norm, as the lesson on clipping writes it out:
    every value times one factor, which is 1 for a short gradient."""
    scale = min(1.0, max_norm / (global_norm(gradient) + 1e-6))
    return [value * scale for value in gradient]


def gradients(seed, kind, count=1000, length=10):
    """Seeded gradients of ten values each. One value of each gradient is
    made huge (a million times larger) or NaN, by `kind`."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        gradient = [rng.gauss(0, 1) for _ in range(length)]
        place = rng.randrange(length)
        gradient[place] = gradient[place] * 1e6 if kind == "huge" else NAN
        out.append(gradient)
    return out
