"""Shared by the lesson's tests: where the files are, how to run one alone,
and a small stand-in for a decoder with seeded texts to write on from. The
lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "left_pad"
FIXTURES = HERE.parent / "fixtures"

# The seeded world: 600 short texts of a made-up help center, 400 to learn from and 200 held out. The stand-in for
# the model is a table from the last two tokens of a row to the token that most often followed them in the 400
# texts; where it has no such pair it goes by the last token alone, and where it has not seen that either, as with
# a pad, it writes the token that was the most frequent of all, which is the end of a text. A prompt is the first 2
# to 6 words of a held out text. None of this is a real model: a real decoder looks at every token of a row, and
# what it writes after a pad is not an empty answer but anything at all. The numbers show how many prompts of a
# batch are harmed by the side of the pads, and not what a real model writes.
RUN = {"seed": 14701, "texts": 600, "learned": 400, "limit": 12}
PAD, END = "<pad>", "<end>"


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


@functools.lru_cache(maxsize=None)
def texts(seed=RUN["seed"]):
    """The seeded texts, each a tuple of words: a subject, a verb, and a time, now and then with a clause before or
    after them."""
    rng = random.Random(seed)

    def pick(items):
        return items[int(rng.random() * len(items))]

    subjects = ["the refund", "your order", "the export", "a trial", "the invoice", "our team"]
    verbs = ["arrives", "ships", "ends", "renews", "is ready", "was sent"]
    times = ["in five days", "by friday", "this week", "on the first", "within a month"]
    extras = ["after review", "by email", "at no cost", "with a receipt"]
    out = []
    for _ in range(RUN["texts"]):
        words = (pick(subjects) + " " + pick(verbs) + " " + pick(times)).split()
        if rng.random() < 0.5:
            words += pick(extras).split()
        if rng.random() < 0.3:
            words = "as you asked".split() + words
        out.append(tuple(words))
    return tuple(out)


@functools.lru_cache(maxsize=None)
def model(seed=RUN["seed"]):
    """The stand-in for the model, learned from the first 400 texts: a function from a row to its next token."""
    pairs, singles, every = {}, {}, {}
    for text in texts(seed)[:RUN["learned"]]:
        row = list(text) + [END]
        for place in range(1, len(row)):
            before = row[place - 2] if place >= 2 else "<start>"
            for table, key in ((pairs, (before, row[place - 1])), (singles, row[place - 1])):
                table.setdefault(key, {})
                table[key][row[place]] = table[key].get(row[place], 0) + 1
            every[row[place]] = every.get(row[place], 0) + 1

    def best(table):
        return sorted(table, key=lambda token: (-table[token], token))[0]

    pair_table = {key: best(table) for key, table in pairs.items()}
    single_table = {key: best(table) for key, table in singles.items()}
    fallback = best(every)

    def next_token(row):
        before = row[-2] if len(row) >= 2 else "<start>"
        if (before, row[-1]) in pair_table:
            return pair_table[(before, row[-1])]
        return single_table.get(row[-1], fallback)

    return next_token


@functools.lru_cache(maxsize=None)
def prompts(seed=RUN["seed"]):
    """The 200 prompts, each a list of the first 2 to 6 words of a held out text, and the words that follow them."""
    rng = random.Random(seed + 1)
    out = []
    for text in texts(seed)[RUN["learned"]:]:
        cut = 2 + int(rng.random() * min(5, len(text) - 2))
        out.append((list(text[:cut]), list(text[cut:])))
    return tuple(out)
