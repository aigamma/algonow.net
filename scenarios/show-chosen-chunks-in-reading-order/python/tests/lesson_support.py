"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the listing in reading order made another way (a group for each
document), and seeded questions whose answer is a run of steps in one
document."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "reading_order"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 10201, "questions": 1000, "documents": 6, "chunks": 8}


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


def reading_order_another_way(chosen):
    """The listing in reading order another way: a group for each document
    in the order in which the documents first appear, each group ordered by
    the place, and the groups put one after another."""
    groups = {}
    for chunk in chosen:
        groups.setdefault(chunk[0], []).append(chunk)
    return [chunk for group in groups.values() for chunk in sorted(group, key=lambda chunk: chunk[1])]


def out_of_order(listing):
    """How many pairs of chunks of the same document stand the wrong way
    round in a listing: a later place before an earlier one."""
    return sum(1 for early in range(len(listing)) for late in range(early + 1, len(listing))
               if listing[early][0] == listing[late][0] and listing[early][1] > listing[late][1])


def questions(seed=RUN["seed"], count=RUN["questions"], documents=RUN["documents"], size=RUN["chunks"]):
    """Seeded questions, each a list of chunks (document, place, score, text).
    The answer of a question is a run of three to six steps that follow each
    other in one document; those chunks score high, between 0.6 and 0.95. One
    or two chunks of another document score nearly as high, and every other
    chunk scores low."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        target, other = rng.sample(range(documents), 2)
        length = rng.randint(3, 6)
        begin = rng.randint(1, size - length + 1)
        steps = set(range(begin, begin + length))
        near = set(rng.sample(range(1, size + 1), rng.randint(1, 2)))
        chunks = []
        for document in range(documents):
            for place in range(1, size + 1):
                if document == target and place in steps:
                    score = rng.uniform(0.6, 0.95)
                elif document == other and place in near:
                    score = rng.uniform(0.5, 0.9)
                else:
                    score = rng.uniform(0.05, 0.45)
                chunks.append((f"doc{document}", place, round(score, 4), f"doc{document} part {place}"))
        out.append(chunks)
    return out
