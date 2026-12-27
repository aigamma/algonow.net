"""Shared by the lesson's tests: where the files are, how to run one alone,
the stage, the table, and the ceilings made another way, and a seeded log
of an evaluation in which what a real log hides is known. The lesson files
do not import this module, and they run without it."""
import collections
import fractions
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "stage_split"
FIXTURES = HERE.parent / "fixtures"

# The seeded log: 2,000 questions, each with a difficulty from 0 to 1. The
# passage is retrieved with a chance of 0.85 less half the difficulty. With
# the passage the answer is right with a chance of 0.95 less 0.3 times the
# difficulty, and without it with 0.15 less 0.1 times the difficulty. So a
# hard question is both harder to retrieve for and harder to answer, which
# is what a split of a log cannot see. All of this is made up.
RUN = {"seed": 12711, "questions": 2000}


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


# The stage another way: looked up in a table of the four cases.
CASES = {(True, True): None, (False, True): None, (False, False): "retriever", (True, False): "generator"}


def stage_another_way(gold, retrieved, graded):
    return CASES[(any(chunk == gold for chunk in retrieved), bool(graded))]


def table_another_way(log):
    """The four counts from a counter of pairs."""
    counted = collections.Counter((any(chunk == gold for chunk in retrieved), bool(graded)) for name, gold, retrieved, graded in log)
    return {key: counted[key] for key in CASES}


def ceilings_another_way(log):
    """Both ceilings from the log itself, as exact fractions."""
    with_passage = [graded for name, gold, retrieved, graded in log if gold in retrieved]
    lucky = sum(1 for name, gold, retrieved, graded in log if gold not in retrieved and graded)
    retriever = float(fractions.Fraction(sum(1 for graded in with_passage if graded), len(with_passage))) if with_passage else None
    return retriever, float(fractions.Fraction(len(with_passage) + lucky, len(log)))


def chances(difficulty, shared):
    """The three chances of a question: that its passage is retrieved, that the answer is right with the passage,
    and that it is right without. `shared` says how much the difficulty moves all three: 0 for not at all."""
    lean = shared * (0.5 - difficulty)
    return 0.6 + 0.5 * lean, 0.8 + 0.3 * lean, 0.1 + 0.1 * lean


@functools.lru_cache(maxsize=None)
def seeded(seed=RUN["seed"], count=RUN["questions"], shared=1.0):
    """A seeded log and what it hides. The log has the shape of the lesson's: a name, the chunk with the answer,
    three retrieved chunks, and the grade. Hidden, for every question: its difficulty, the draws that decided
    the retrieval and the answer with the passage, whether the answer is right with the passage and without it,
    and whether the passage was among six candidates before the cut to three."""
    rng = random.Random(seed)
    log, hidden = [], []
    for number in range(count):
        difficulty = rng.random()
        found, with_it, without = chances(difficulty, shared)
        draw_found, draw_with, draw_without, draw_candidate, place = rng.random(), rng.random(), rng.random(), rng.random(), int(rng.random() * 3)
        hit = draw_found < found
        right_with, right_without = draw_with < with_it, draw_without < without
        retrieved = [f"x{number}a", f"x{number}b", f"x{number}c"]
        if hit:
            retrieved[place] = f"c{number}"
        candidate = hit or draw_candidate < 0.75
        log.append((f"q{number}", f"c{number}", tuple(retrieved), right_with if hit else right_without))
        hidden.append({"difficulty": difficulty, "found": draw_found, "with": draw_with, "right with": right_with, "right without": right_without, "candidate": candidate, "chances": (found, with_it, without)})
    return tuple(log), tuple(hidden)
