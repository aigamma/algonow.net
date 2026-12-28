"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded tickets of an old product and of a new one. The lesson files do
not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "old_and_new"
FIXTURES = HERE.parent / "fixtures"

# The seeded worlds. Each of 100 worlds has 200 old tickets and 100 new ones to train on, and 200 of each to test on.
# An old ticket is about billing or about shipping, one as likely as the other. It has one or two of the six words
# of its kind and one to three words that say nothing. A new ticket is one of the new product: it has the word go,
# three in ten are about billing, and those have one or two of three words that only the new product has. Seven in
# ten are about shipping and have one of the old words for shipping. And the word refund, an old word for billing,
# stands in eight of ten new tickets about shipping and in three of ten about billing, since a return of the new
# product is called a refund parcel. So the new tickets use one old word the other way round, by construction. A
# model is trained for five rounds at a rate of 0.1. The numbers show what training on the new tickets alone does to
# such a word, and what mixing old tickets in costs and gives, and not how much a real model forgets.
RUN = {"seed": 15901, "worlds": 100, "old": 200, "new": 100, "test": 200, "rounds": 5, "rate": 0.1}
FILL = "my the is a please hello thanks order account today again still help need".split()
OLD_BILLING = "refund charge charged payment card bill".split()
OLD_SHIPPING = "parcel track late delivery courier address".split()
NEW_BILLING = "invoice vat receipt".split()
WORD = "refund"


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


def old_ticket(rng):
    """A ticket of the old product, with 1 for billing and 0 for shipping."""
    label = rng.random() < 0.5
    words = rng.sample(OLD_BILLING if label else OLD_SHIPPING, rng.choice([1, 1, 2])) + rng.sample(FILL, rng.randint(1, 3))
    rng.shuffle(words)
    return " ".join(words), int(label)


def new_ticket(rng):
    """A ticket of the new product."""
    label = rng.random() < 0.3
    words = ["go"] + rng.sample(FILL, rng.randint(1, 3))
    if label:
        words += rng.sample(NEW_BILLING, rng.choice([1, 2]))
    else:
        words += rng.sample(OLD_SHIPPING, 1)
    if rng.random() < (0.3 if label else 0.8):
        words.append(WORD)
    rng.shuffle(words)
    return " ".join(words), int(label)


@functools.lru_cache(maxsize=None)
def worlds(seed=RUN["seed"]):
    """The worlds of one seed: for each the old and the new tickets to train on, and the old and the new ones to
    test on."""
    rng = random.Random(seed)
    made = []
    for _ in range(RUN["worlds"]):
        made.append((tuple(old_ticket(rng) for _ in range(RUN["old"])), tuple(new_ticket(rng) for _ in range(RUN["new"])),
                     tuple(old_ticket(rng) for _ in range(RUN["test"])), tuple(new_ticket(rng) for _ in range(RUN["test"]))))
    return tuple(made)


def with_word(examples):
    """The tickets about billing that have the word and no other old word for billing."""
    return [(text, label) for text, label in examples if label == 1 and WORD in text.split() and not set(text.split()) & (set(OLD_BILLING) - {WORD})]


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], module_name="solution"):
    """Every world with the functions of a lesson file: the model before, after training on the new tickets alone,
    after training on a mix, with a tenth of the rate, and trained on everything from nothing. For each way the old
    and the new test tickets that it reads rightly, those among the old tickets that hang on the one word, and the
    examples that a round of training has."""
    module = __import__(f"old_and_new.{module_name}", fromlist=["trained"])
    rounds, rate = RUN["rounds"], RUN["rate"]
    out = {}

    def note(name, weights, old_test, new_test, examples):
        row = out.setdefault(name, {"old": 0, "new": 0, "word": 0, "word of": 0, "examples": 0, "weight": 0.0, "least old": len(old_test)})
        right = len(old_test) - len(module.misread(weights, old_test))
        hang = with_word(old_test)
        row["old"] += right
        row["new"] += len(new_test) - len(module.misread(weights, new_test))
        row["word"] += len(hang) - len(module.misread(weights, hang))
        row["word of"] += len(hang)
        row["examples"] += examples
        row["weight"] += weights.get(WORD, 0.0)
        row["least old"] = min(row["least old"], right)

    for old, new, old_test, new_test in worlds(seed):
        old, new = list(old), list(new)
        before = module.trained({}, old, rounds, rate)
        note("before", before, old_test, new_test, len(old))
        note("alone", module.trained(before, new, rounds, rate), old_test, new_test, len(new))
        for every in (1, 2, 4, 10):
            mix = module.mixed(new, old, every)
            note(f"every {every}", module.trained(before, mix, rounds, rate), old_test, new_test, len(mix))
        note("slow", module.trained(before, new, rounds, rate / 10), old_test, new_test, len(new))
        note("all", module.trained({}, old + new, rounds, rate), old_test, new_test, len(old) + len(new))
    return out
