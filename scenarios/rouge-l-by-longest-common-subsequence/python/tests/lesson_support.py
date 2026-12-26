"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the longest common subsequence found another way (by trying every
subsequence of the shorter list, and by a recursion that remembers its
answers), a test for one list being in another in order, and seeded random
lists and shuffles."""
import functools
import itertools
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "rouge_l"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
SHUFFLES = {"seed": 4302, "count": 1000}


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


def in_order(part, whole):
    """True when the items of `part` are in `whole`, in the same order."""
    rest = iter(whole)
    return all(any(item == other for other in rest) for item in part)


def longest_by_trying(first, second):
    """The length of the longest common subsequence, found by trying every
    subsequence of the shorter list, longest first. For short lists only."""
    short, long = (first, second) if len(first) <= len(second) else (second, first)
    assert len(short) <= 14, "too long to try every subsequence"
    for size in range(len(short), 0, -1):
        for places in itertools.combinations(range(len(short)), size):
            if in_order([short[place] for place in places], long):
                return size
    return 0


def longest_by_recursion(first, second):
    """The same length by the rule the table follows, written as a function
    that calls itself and remembers what it has already worked out."""
    @functools.lru_cache(maxsize=None)
    def longest(i, j):
        if i == 0 or j == 0:
            return 0
        if first[i - 1] == second[j - 1]:
            return longest(i - 1, j - 1) + 1
        return max(longest(i - 1, j), longest(i, j - 1))
    return longest(len(first), len(second))


def random_words(rng, most=9, letters="abcd"):
    """A short list of one-letter words from a small alphabet, so that the
    same word comes up again and again."""
    return [rng.choice(letters) for _ in range(rng.randint(0, most))]


def shuffled_texts(reference_words, seed=SHUFFLES["seed"], count=SHUFFLES["count"]):
    """The words of the reference in a thousand random orders, as texts."""
    rng = random.Random(seed)
    texts = []
    for _ in range(count):
        mixed = list(reference_words)
        rng.shuffle(mixed)
        texts.append(" ".join(mixed))
    return texts
