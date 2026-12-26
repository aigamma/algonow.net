"""Shared by the lesson's two test modules: run one file alone in an empty
directory, citations found with a regular expression (where the lesson
splits the text at brackets), an independent packing that walks the hits
with a running total kept in a list, and seeded random result lists."""
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "cited_sources"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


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


def found_by_pattern(answer):
    """Every run of digits that stands alone in a pair of square brackets."""
    return [int(digits) for digits in re.findall(r"\[(\d+)\]", answer)]


def found_lists_by_pattern(answer):
    """Every pair of brackets that holds numbers with commas between them and nothing else."""
    numbers = []
    for inside in re.findall(r"\[([^\[\]]*)\]", answer):
        pieces = [piece.strip() for piece in inside.split(",")]
        if all(re.fullmatch(r"\d+", piece) for piece in pieces):
            numbers.extend(int(piece) for piece in pieces)
    return numbers


def greedy(hits, budget):
    """The positions of the hits that are kept when each one is taken if it
    still fits beside the ones taken before it."""
    taken = []
    for position, (_, text) in enumerate(hits):
        if sum(len(hits[earlier][1].split()) for earlier in taken) + len(text.split()) <= budget:
            taken.append(position)
    return taken


def random_hits(rng):
    """Three to eight hits of four to forty words each."""
    return [(f"doc-{number}.md", " ".join(["w"] * rng.randint(4, 40))) for number in range(rng.randint(3, 8))]


def random_packs(seed=1701, runs=1000):
    """Seeded random result lists with a budget of twenty to ninety words."""
    rng = random.Random(seed)
    packs = []
    for _ in range(runs):
        hits = random_hits(rng)
        packs.append((hits, rng.randint(20, 90)))
    return packs


PIECES = ["[1]", "[2]", "[12]", "[x]", "[]", "[ 3 ]", "[1, 2]", "[4,5]", "[6, y]", "[7,]", "[", "]", "word", "two words.", "[[8]", "[9]]", "[10][11]", "[٣]"]


def random_answer(rng):
    """An answer glued together from pieces that look like citations, and pieces that only nearly do."""
    return " ".join(rng.choice(PIECES) for _ in range(rng.randint(0, 9)))
