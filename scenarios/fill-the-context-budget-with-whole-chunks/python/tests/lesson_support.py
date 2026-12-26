"""Shared by the lesson's two test modules: run one file alone in an empty
directory, packings made another way (with running totals, and by a
recursion), what a cut leaves of each part found another way, and seeded
queries with retrieved chunks of many sizes."""
import itertools
import os
import random
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "context_budget"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8401, "queries": 2000, "limit": 400, "instructions": 40, "chunks": 8}
ANSWER_AT = [45, 25, 12, 8, 5, 3, 1, 1]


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


def words(text):
    return len(text.split())


def pack_another_way(chunks, room):
    """The pack of the worked example another way: the running totals of
    the sizes, and as many chunks from the front as have a total that fits."""
    totals = list(itertools.accumulate(words(chunk) for chunk in chunks))
    return chunks[:sum(1 for total in itertools.takewhile(lambda one: one <= room, totals))]


def pack_skipping_another_way(chunks, room):
    """The pack of the practice variation another way, by a recursion: the
    first chunk is kept if it fits, and the rest is packed into what is
    left."""
    if not chunks:
        return []
    if words(chunks[0]) <= room:
        return [chunks[0]] + pack_skipping_another_way(chunks[1:], room - words(chunks[0]))
    return pack_skipping_another_way(chunks[1:], room)


def left_of_another_way(sizes, limit):
    """What a cut leaves of each part another way: every token is given
    the number of its part, the list is cut, and the numbers are counted."""
    owners = [part for part, size in enumerate(sizes) for _ in range(size)][:max(0, limit)]
    counts = Counter(owners)
    return [counts[part] for part in range(len(sizes))]


def text_of(name, count):
    """A text of `count` words that says which part it is."""
    return " ".join(f"{name}-{place}" for place in range(count))


def queries(count=RUN["queries"], seed=RUN["seed"]):
    """Seeded queries: instructions of 40 tokens, a question of 8 to 30,
    and 8 retrieved chunks of 20 to 120 tokens in the order of their rank.
    One chunk holds the answer: the first in 45 of 100 queries, the
    second in 25, and so on down the ranks."""
    rng = random.Random(seed)
    out = []
    for number in range(count):
        chunks = [text_of(f"q{number}c{rank}", rng.randint(20, 120)) for rank in range(RUN["chunks"])]
        out.append({"instructions": text_of("rule", RUN["instructions"]), "question": text_of(f"q{number}ask", rng.randint(8, 30)), "chunks": chunks,
                    "answer": rng.choices(range(RUN["chunks"]), ANSWER_AT)[0]})
    return out
