"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the depth and the rate made another way (a regular expression and a
product in a loop), models of other sizes, and seeded parameter names in four
ways to name a layer, with names that have no layer among them."""
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "layer_rates"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9901, "names": 1000}
WAYS = ["encoder.layer.{}.output.weight", "h.{}.attn.weight", "decoder.layers.{}.fc1.weight", "model.blocks.{}.norm2.bias"]
NO_LAYER = ["classifier.weight", "embeddings.position.weight", "pooler.dense.bias", "lm_head.weight", "norm_f.weight", "wte.weight", "fc1.bias"]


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


def model(layers):
    """The names of a model with this many layers, from the input to the output."""
    return ["embeddings.word.weight"] + [f"encoder.layer.{number}.output.weight" for number in range(layers)] + ["classifier.weight"]


def depth_another_way(name, layers):
    """The depth of a parameter another way, with regular expressions."""
    if re.match(r"embeddings\.", name):
        return 0
    found = re.match(r"encoder\.layer\.([0-9]+)\.", name)
    if found:
        return int(found.group(1)) + 1
    if re.match(r"classifier\.", name):
        return layers + 1
    raise ValueError(name)


def shipped_another_way(name, layers):
    """What shipped another way: the character after the second dot."""
    if name.startswith("embeddings"):
        return 0
    if name.startswith("encoder.layer."):
        return int(name.split(".", 2)[2][0]) + 1
    return layers + 1


def rate_another_way(depth, layers, base, decay):
    """The rate at a depth another way: the base rate, multiplied by the
    decay once for every step down from the top."""
    value = base
    for _ in range(layers + 1 - depth):
        value *= decay
    return value


def layer_another_way(name):
    """The number of a layer another way: a regular expression for a part
    that is nothing but digits."""
    found = re.search(r"(?:^|\.)([0-9]+)(?:\.|$)", name)
    return int(found.group(1)) if found else None


def names(seed=RUN["seed"], count=RUN["names"]):
    """Seeded parameter names: (the name, the number of its layer or None).
    Four in five name a layer of 0 to 47 in one of four ways, and one in five
    has no layer."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        if rng.random() < 0.2:
            out.append((rng.choice(NO_LAYER), None))
        else:
            number = rng.randrange(48)
            out.append((rng.choice(WAYS).format(number), number))
    return out
