"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the front found another way (by sorting once and walking the
costs upward), seeded random configurations with many equal values, and
simulated evaluations in which accuracy rises with the logarithm of the
cost, with noise."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "pareto_front"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
EVALUATIONS = {"seed": 5501, "evaluations": 200, "configs": 24}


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


def names_of(configs):
    return [config["name"] for config in configs]


def front_another_way(configs):
    """The front found another way: walk the costs upward, and at every
    cost keep the most accurate configurations when they are more accurate
    than everything cheaper. Nothing is compared pair by pair. Returns the
    names, cheapest first and by name inside one cost."""
    kept = []
    best_so_far = -math.inf
    for cost in sorted({config["cost"] for config in configs}):
        here = [config for config in configs if config["cost"] == cost]
        top = max(config["accuracy"] for config in here)
        if top > best_so_far:
            kept += sorted(config["name"] for config in here if config["accuracy"] == top)
            best_so_far = top
    return kept


def front_of_three_another_way(configs):
    """The front on accuracy, cost, and seconds, straight from its
    definition on triples in which lower is better everywhere."""
    def triple(config):
        return (-config["accuracy"], config["cost"], config["seconds"])

    kept = []
    for config in configs:
        mine = triple(config)
        beaten = any(all(theirs <= own for theirs, own in zip(triple(other), mine)) and triple(other) != mine for other in configs)
        if not beaten:
            kept.append(config)
    return [config["name"] for config in sorted(kept, key=lambda config: (config["cost"], config["name"]))]


def random_configs(rng, most=14, seconds=False):
    """Up to `most` configurations whose accuracy and cost come from small
    sets, so that equal values and twins are common."""
    configs = []
    for number in range(rng.randint(1, most)):
        config = {"name": f"r{number:02d}", "accuracy": rng.choice([70.0, 72.5, 75.0, 80.0, 80.0, 82.5, 85.0, 90.0]),
                  "cost": rng.choice([0.5, 1.0, 1.0, 1.5, 2.0, 3.0, 4.5])}
        if seconds:
            config["seconds"] = rng.choice([0.4, 0.8, 0.8, 1.2, 2.0])
        configs.append(config)
    return configs


def simulated_evaluations(seed=EVALUATIONS["seed"], evaluations=EVALUATIONS["evaluations"], configs=EVALUATIONS["configs"]):
    """Evaluations of `configs` configurations each. A configuration costs
    between a quarter of a dollar and eight dollars for a thousand requests.
    Its accuracy rises with the cost and levels off near 90: 67 at a quarter
    of a dollar, 78 at one dollar, 85 at two, 89 at four. On top of that
    comes noise of 2 points, so more money buys accuracy on average, and
    not for every configuration."""
    rng = random.Random(seed)
    out = []
    for _ in range(evaluations):
        one = []
        for number in range(configs):
            cost = round(0.25 * 2 ** rng.uniform(0, 5), 2)
            accuracy = round(min(97.0, 90 - 28 * math.exp(-cost / 1.2) + rng.gauss(0, 2)), 1)
            one.append({"name": f"g{number:02d}", "accuracy": accuracy, "cost": cost})
        out.append(one)
    return out
