"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the two labels of a ticket found another way (from the place of
each sign among the words, without cutting any text), and seeded tickets
with one request at a random place."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "seen_text"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7101, "tickets": 5000, "shortest": 8, "longest": 40, "with_request": 0.85}
FILLER = ["hello", "we", "have", "used", "the", "product", "for", "years", "and", "my", "team", "likes", "it", "but", "since", "last", "week", "there", "is", "one", "thing",
          "that", "I", "want", "to", "ask", "about", "please", "thanks", "today"]
REQUESTS = {"cancel": "cancel", "refund": "refund", "error": "bug"}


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


def label_by_places(text, signs, visible):
    """The label of a text another way: for each sign in turn, the places
    of the words that hold it are looked up, and the sign counts when one
    of those places is visible. `visible(place, count)` says whether the
    word at `place` of `count` words can be seen. Nothing is cut."""
    words = text.split()
    for sign, label in signs:
        for place, word in enumerate(words):
            if sign in word.lower() and visible(place, len(words)):
                return label
    return "question"


def everything(place, count):
    return True


def first_words(limit):
    return lambda place, count: place < limit


def both_ends(limit):
    """The words that a cut of the first limit // 2 and the last words of a text keeps, `limit` in all."""
    head = limit // 2
    return lambda place, count: count <= limit or place < head or place >= count - (limit - head)


def tickets(seed=RUN["seed"], count=RUN["tickets"], where="story"):
    """`count` tickets of eight to forty words. In most of them one word is
    a request; the others ask nothing. With where="story" the request
    stands as it does in tickets that tell a story: among the first five
    words in four tickets of ten, among the last five in four and a half,
    and anywhere in the rest. With where="anywhere" every place is as
    likely as any other. Returns a list of (id, text, place of the
    request or None)."""
    rng = random.Random(seed)
    out = []
    for number in range(count):
        words = [rng.choice(FILLER) for _ in range(rng.randint(RUN["shortest"], RUN["longest"]))]
        place = None
        if rng.random() < RUN["with_request"]:
            kind = rng.random()
            if where == "anywhere" or kind >= 0.85:
                place = rng.randrange(len(words))
            elif kind < 0.40:
                place = rng.randrange(5)
            else:
                place = len(words) - 1 - rng.randrange(5)
            words[place] = rng.choice(sorted(REQUESTS))
        out.append((f"s{number:04d}", " ".join(words), place))
    return out
