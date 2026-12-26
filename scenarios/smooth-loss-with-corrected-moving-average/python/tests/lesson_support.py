"""Shared by the lesson's two test modules: run one file alone in an empty
directory, run a few lines in a process of their own or a call in a thread
(so that a loop that never ends is a failed test and not a test run that
hangs), a moving average
written out in full as a weighted mean, with no running value in it, an
average that starts at the first loss, seeded random runs, and a simulated
run whose true loss is known."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "loss_average"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 4501, "steps": 600, "noise": 0.15}


def minimal_environment():
    return {key: value for key, value in os.environ.items() if key.upper() in KEEP}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=minimal_environment(),
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def last_line_of(code, seconds=20):
    """Run a few lines against the worked solution in a process of their own
    and return the last line it wrote, to either stream. A call that does
    not come back within `seconds` gives the words 'did not end'."""
    program = f"import sys\nsys.path.insert(0, {str(PACKAGE)!r})\nfrom solution import *\n{code}\n"
    try:
        result = subprocess.run([sys.executable, "-I", "-S", "-c", program], env=minimal_environment(),
                                capture_output=True, text=True, timeout=seconds)
    except subprocess.TimeoutExpired:
        return "did not end"
    lines = (result.stdout + result.stderr).strip().splitlines()
    return lines[-1] if lines else ""


def ends(function, *arguments, seconds=5):
    """Call a function that loops until a condition holds, and give its
    result. If it has not come back after `seconds`, raise: the test then
    fails, where it would otherwise never finish. The call runs in a thread
    that the end of the test run takes with it."""
    box = {}

    def work():
        try:
            box["result"] = function(*arguments)
        except Exception as error:
            box["error"] = error

    thread = threading.Thread(target=work, daemon=True)
    thread.start()
    thread.join(seconds)
    if thread.is_alive():
        raise TimeoutError(f"{function.__name__}{arguments} did not end within {seconds} seconds")
    if "error" in box:
        raise box["error"]
    return box["result"]


def weighted_mean(losses, beta):
    """The corrected average after every step, written out in full: every
    loss so far gets the weight beta to the power of its age, and the
    weighted sum is divided by the sum of the weights. No running value, no
    1 - beta, and no share that is filled."""
    curve = []
    for count in range(1, len(losses) + 1):
        weights = [beta ** (count - place) for place in range(1, count + 1)]
        curve.append(sum(weight * loss for weight, loss in zip(weights, losses[:count])) / sum(weights))
    return curve


def from_first(losses, beta):
    """A moving average that starts at the first loss, with no correction."""
    average = losses[0]
    curve = []
    for loss in losses:
        average = beta * average + (1 - beta) * loss
        curve.append(average)
    return curve


def window_mean(losses, size):
    """The plain mean of the last `size` losses, or of all of them while
    there are fewer."""
    curve = []
    for count in range(1, len(losses) + 1):
        window = losses[max(0, count - size):count]
        curve.append(sum(window) / len(window))
    return curve


def spikes_in_full(losses, beta, factor):
    """The practice variation worked out another way: for every step after
    the first, the weighted mean of the losses before it is computed from
    scratch."""
    found = []
    for step in range(2, len(losses) + 1):
        before = weighted_mean(losses[:step - 1], beta)[-1]
        if losses[step - 1] > factor * before:
            found.append(step)
    return found


def random_run(rng):
    """The losses of a run of one to forty steps, and a beta."""
    count = rng.randint(1, 40)
    beta = rng.choice([0.0, 0.5, 0.9, 0.99, round(rng.random() * 0.98, 3)])
    return [round(rng.uniform(0.05, 6.0), 3) for _ in range(count)], beta


def simulated_run(seed=RUN["seed"], steps=RUN["steps"], noise=RUN["noise"]):
    """A run whose true loss is known: it falls from about 2.5 toward 0.5,
    and every step adds noise to it. Returns the true loss and the loss
    that a dashboard would see."""
    rng = random.Random(seed)
    true = [0.5 + 2.0 * math.exp(-step / 300) for step in range(1, steps + 1)]
    seen = [value + rng.gauss(0, noise) for value in true]
    return true, seen


def mean_gap(curve, true, upto=None):
    """The mean distance between a curve and the true loss over the first
    `upto` steps, or over all of them."""
    count = upto or len(true)
    return sum(abs(one - other) for one, other in zip(curve[:count], true[:count])) / count
