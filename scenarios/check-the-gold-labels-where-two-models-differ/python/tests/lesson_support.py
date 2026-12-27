"""Shared by the lesson's tests: where the files are, how to run one alone,
seeded test sets whose gold labels were proposed by the old model, and
other ways of choosing which labels a person checks. The lesson files do
not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "gold_audit"
FIXTURES = HERE.parent / "fixtures"

# The seeded test set: 2,000 tickets with one of five labels. The old model
# is right for 84 of 100. It proposed the gold labels, and a person in a
# hurry caught half of its mistakes; the other half are in the gold labels.
# That person also turned 1 of 100 right proposals into a wrong label. The
# new model is right for 89 of 100, and it makes a quarter of the old
# model's mistakes with the very same wrong answer. All of this is made up:
# it shows what each way of checking labels does with one such test set,
# and not how good any real model or any real annotator is.
RUN = {"seed": 13901, "cases": 2000, "old_right": 0.84, "caught": 0.5, "slip": 0.01, "new_right": 0.89, "shared": 0.25}
LABELS = ("billing", "login", "shipping", "refund", "other")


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


def _other(rng, label):
    left = [item for item in LABELS if item != label]
    return left[int(rng.random() * len(left))]


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"], cases=RUN["cases"]):
    """Four dictionaries by case: the true label, the gold label, the answer of the old model, and the answer of
    the new model. The gold labels were proposed by the old model."""
    rng = random.Random(seed)
    truth, gold, old, new = {}, {}, {}, {}
    alone = (1 - RUN["new_right"] - (1 - RUN["old_right"]) * RUN["shared"]) / (1 - (1 - RUN["old_right"]) * RUN["shared"])
    for number in range(cases):
        case = f"k{number + 1:04d}"
        label = LABELS[int(rng.random() * len(LABELS))]
        truth[case] = label
        said = label if rng.random() < RUN["old_right"] else _other(rng, label)
        old[case] = said
        if said != label:
            gold[case] = label if rng.random() < RUN["caught"] else said
        else:
            gold[case] = _other(rng, label) if rng.random() < RUN["slip"] else label
        if said != label and rng.random() < RUN["shared"]:
            new[case] = said
        else:
            new[case] = _other(rng, label) if rng.random() < alone else label
    return truth, gold, old, new


@functools.lru_cache(maxsize=None)
def independent(seed, cases=RUN["cases"], wrong=0.085):
    """The same kind of test set with gold labels whose mistakes have nothing to do with either model: a person
    made them alone, and is wrong for 85 of 1,000."""
    rng = random.Random(seed)
    truth, gold, old, new = {}, {}, {}, {}
    for number in range(cases):
        case = f"k{number + 1:04d}"
        label = LABELS[int(rng.random() * len(LABELS))]
        truth[case] = label
        gold[case] = _other(rng, label) if rng.random() < wrong else label
        old[case] = label if rng.random() < RUN["old_right"] else _other(rng, label)
        new[case] = label if rng.random() < RUN["new_right"] else _other(rng, label)
    return truth, gold, old, new


def sometimes_wrong(truth, rate, seed):
    """What a person says who is wrong about `rate` of the cases."""
    rng = random.Random(seed)
    said = {}
    for case, label in truth.items():
        said[case] = _other(rng, label) if rng.random() < rate else label
    return said


def off_gold(gold, *models):
    """Another list to check: the cases where any of the models gives another answer than the gold label."""
    return [case for case in gold if any(answers[case] != gold[case] for answers in models)]
