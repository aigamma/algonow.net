"""Shared by the lesson's tests: where the files are, how to run one alone,
the model made another way, replies drawn by chance, and seeded answers and
conversations. The lesson files do not import this module, and they run
without it."""
import collections
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "end_token"
FIXTURES = HERE.parent / "fixtures"

# The seeded answers: 2,000 of them, each of one to four short sentences
# about a refund, an export, a key, and the like, with a period after every
# sentence. The model is the table of the lesson: which token follows
# which. A reply is drawn from it by chance, each next token as often as
# it followed in the training rows, where the lesson takes the most
# frequent one. All of this is made up, and a table of pairs is no
# language model: it shows what the end token does, and not how a real
# model writes.
RUN = {"seed": 12901, "answers": 2000, "replies": 1000, "limit": 60}

SUBJECTS = ("refund", "export", "key", "seat", "invoice", "password", "report", "card")
VERBS = ("is", "was", "will be")
STATES = ("sent", "ready", "open", "closed", "late", "new")
PLACES = ("on the billing page", "by mail", "in the settings", "for the team", "within five days")
QUESTIONS = ("where is it", "what now", "and then", "is it done", "how long")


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


def learn_another_way(rows, start="<start>"):
    """The table from a counter of pairs, with the followers of a token in the order in which they were first seen."""
    pairs = collections.Counter()
    for row in rows:
        pairs.update(zip([start] + list(row), row))
    table = {}
    for (before, after), count in pairs.items():
        table.setdefault(before, {})[after] = count
    return table


def follow_another_way(table, token):
    """The most frequent follower from a sorted list: the highest count, and of equal counts the one seen first."""
    followers = list(table.get(token, {}).items())
    ranked = sorted(range(len(followers)), key=lambda place: (-followers[place][1], place))
    return followers[ranked[0]][0] if ranked else None


def reply_another_way(table, first, limit, end="<end>"):
    """A reply from a for loop with one round for every token that the limit allows."""
    tokens = [first]
    for _ in range(limit - 1):
        after = follow_another_way(table, tokens[-1])
        if after is None or after == end:
            return tokens, after == end
        tokens.append(after)
    return tokens, False


def drawn(table, rng, limit, first="<start>", end="<end>"):
    """A reply drawn by chance: each next token as often as it followed in the training rows. The tokens, and
    whether the model stopped by itself."""
    tokens, token = [], first
    while len(tokens) < limit:
        followers = table.get(token)
        if not followers:
            return tokens, False
        pick = rng.random() * sum(followers.values())
        for after, count in followers.items():
            pick -= count
            if pick < 0:
                break
        if after == end:
            return tokens, True
        tokens.append(after)
        token = after
    return tokens, False


def sentence(rng):
    words = f"the {SUBJECTS[int(rng.random() * 8)]} {VERBS[int(rng.random() * 3)]} {STATES[int(rng.random() * 6)]}"
    if rng.random() < 0.6:
        words += " " + PLACES[int(rng.random() * 5)]
    return words + " ."


@functools.lru_cache(maxsize=None)
def answers(seed=RUN["seed"], count=RUN["answers"]):
    """Seeded answers, each a text of one to four sentences, mostly one or two."""
    rng = random.Random(seed)
    return tuple(" ".join(sentence(rng) for _ in range(1 + int(rng.random() ** 2 * 4))) for _ in range(count))


@functools.lru_cache(maxsize=None)
def talks(seed=RUN["seed"] + 5, count=500):
    """Seeded conversations of one to four exchanges: a short question of the user, and an answer of one sentence."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        talk = []
        for _ in range(1 + int(rng.random() * 4)):
            talk.append(("user", QUESTIONS[int(rng.random() * 5)]))
            talk.append(("assistant", sentence(rng)))
        out.append(tuple(talk))
    return tuple(out)
