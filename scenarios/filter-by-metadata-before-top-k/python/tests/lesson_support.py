"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent ranking (repeated selection of the best remaining
chunk, where the lesson sorts once), and seeded random shared indexes."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "filtered_search"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
WORKSPACES = ["acme", "globex", "initech"]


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


def select_best(chunks, k, workspace=None):
    """Pick the best remaining chunk k times: the highest score, and among
    equal scores the smallest id. With a workspace, only its chunks are candidates."""
    remaining = [chunk for chunk in chunks if workspace is None or chunk["workspace"] == workspace]
    picked = []
    while remaining and len(picked) < k:
        best = remaining[0]
        for chunk in remaining[1:]:
            if chunk["score"] > best["score"] or (chunk["score"] == best["score"] and chunk["id"] < best["id"]):
                best = chunk
        picked.append(best)
        remaining.remove(best)
    return picked


def id_list(chunks):
    return [chunk["id"] for chunk in chunks]


def random_index(rng, size=None):
    """Five to thirty chunks spread unevenly over three workspaces, with scores
    in hundredths so that equal scores occur, in a shuffled order."""
    size = size or rng.randint(5, 30)
    weights = [rng.randint(1, 6) for _ in WORKSPACES]
    chunks = []
    for number in range(size):
        workspace = rng.choices(WORKSPACES, weights=weights)[0]
        chunks.append({"id": f"{workspace[0]}{number:02d}", "workspace": workspace, "score": rng.randint(0, 99) / 100})
    rng.shuffle(chunks)
    return chunks
