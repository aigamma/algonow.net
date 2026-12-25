"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent merge that marks every word position a hit covers
and reads off the runs (where the lesson sorts the spans and extends the last
one), and seeded random sets of hits."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "chunk_merge"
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


def covered(spans):
    """Every (document, word position) that the spans cover."""
    return {(doc, index) for doc, start, end, _ in spans for index in range(start, end)}


def merge_by_marking(hits, max_gap=0):
    """Mark every word that a hit covers, bridge holes of up to max_gap
    words, and read off the runs: a set of
    (document, first word, word after the last, best score)."""
    found = set()
    for doc in {hit[0] for hit in hits}:
        mine = [hit for hit in hits if hit[0] == doc]
        size = max(end for _, _, end, _ in mine) + 1
        inside = [False] * size                         # is word i part of some hit
        for _, start, end, _ in mine:
            for index in range(start, end):
                inside[index] = True
        index = 0
        while index < size:
            if not inside[index]:
                index += 1
                continue
            first = index
            while True:
                while index < size and inside[index]:
                    index += 1
                hole = index
                while hole < size and not inside[hole]:
                    hole += 1
                if hole < size and hole - index <= max_gap:
                    index = hole                        # a hole small enough to bridge
                else:
                    break
            best = max(score for _, start, end, score in mine if first <= start and end <= index)
            found.add((doc, first, index, best))
    return found


def random_hits(rng):
    """Zero to twelve hits over three documents: spans of one to twelve words
    that start within the first forty, with scores in hundredths."""
    hits = []
    for _ in range(rng.randint(0, 12)):
        start = rng.randint(0, 40)
        hits.append((rng.choice(["a", "b", "c"]), start, start + rng.randint(1, 12), rng.randint(1, 99) / 100))
    return hits
