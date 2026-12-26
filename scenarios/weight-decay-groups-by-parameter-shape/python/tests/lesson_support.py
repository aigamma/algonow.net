"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the splits written another way (a search with a regular
expression for the rule by name, a sort for the rule by shape, a Counter for
the check), the lesson's model under three ways of naming its layers, and
seeded random models."""
import collections
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "decay_groups"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
# The same model, with its normalization layers named in three ways.
STYLES = {
    "ln_": [],
    "LayerNorm": [("h.0.ln_1", "h.0.attn.LayerNorm"), ("h.0.ln_2", "h.0.mlp.LayerNorm"), ("ln_f", "final.LayerNorm")],
    "norm": [("ln_1", "norm1"), ("ln_2", "norm2"), ("ln_f", "norm")],
}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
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


def named_another_way(parameters, pieces):
    """The rule by name, as one search: a name gets no decay when a regular
    expression made of the pieces finds something in it."""
    pattern = re.compile("|".join(re.escape(piece) for piece in pieces)) if pieces else None
    free = [name for name in parameters if pattern is not None and pattern.search(name)]
    return [name for name in parameters if name not in free], free


def shaped_another_way(parameters):
    """The rule by shape, as a stable sort: the names ordered by whether the
    shape has fewer than two dimensions, cut where that changes."""
    ordered = sorted(parameters, key=lambda name: len(parameters[name]) < 2)
    matrices = sum(1 for shape in parameters.values() if len(shape) > 1)
    return ordered[:matrices], ordered[matrices:]


def first_miscounted(parameters, groups):
    """The first parameter, in the order of the model, that is not in
    exactly one group, with the number of groups it is in; None when every
    parameter is in exactly one."""
    seen = collections.Counter(name for group in groups for name in group)
    for name in parameters:
        if seen[name] != 1:
            return name, seen[name]
    return None


def renamed(parameters, style):
    """The model with its layers named in another style."""
    result = {}
    for name, shape in parameters.items():
        for old, new in STYLES[style]:
            name = name.replace(old, new)
        result[name] = shape
    return result


def random_model(rng):
    """Three to twenty parameters with names put together from typical
    pieces, and shapes of zero to four dimensions."""
    model = {}
    size = rng.randint(3, 20)
    while len(model) < size:
        prefix = rng.choice(["embed", "embed.pos", f"h.{rng.randrange(4)}", "head", "final", "embedding"])
        module = rng.choice(["ln_1", "ln_2", "attn", "mlp", "LayerNorm", "norm1", "proj", "rel_bias", "ln_f"])
        suffix = rng.choice(["weight", "bias", "gain"])
        model[f"{prefix}.{module}.{suffix}"] = tuple(rng.randint(1, 64) for _ in range(rng.randint(0, 4)))
    return model
