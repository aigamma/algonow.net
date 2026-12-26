"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the order of versions found another way (every part padded with
zeros to one width, and then compared as text), the newest entry of each
document found with it, and seeded version histories that grow the way real
ones do."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "newest_version"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
STORE = {"seed": 4201, "documents": 1000}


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


def padded(version, width=12):
    """A version with every part padded with zeros to one width, so that
    comparing the texts gives the order of the numbers: "1.9" becomes
    "000000000009" after its "000000000001", which is below "000000000010"."""
    return ".".join(piece.zfill(width) for piece in version.split("."))


def newest_another_way(docs):
    """For each document, the first entry whose padded version is the
    largest, with the documents in the order they first appear."""
    names = []
    for entry in docs:
        if entry["doc"] not in names:
            names.append(entry["doc"])
    return {name: max((entry for entry in docs if entry["doc"] == name), key=lambda entry: padded(entry["version"])) for name in names}


def history(rng):
    """The versions of one document, oldest first: two numbers with a dot.
    Each new version raises the second number by one, or now and then raises
    the first and sets the second back to 0."""
    major, minor = rng.randint(1, 3), rng.randint(0, 6)
    versions = [f"{major}.{minor}"]
    for _ in range(rng.randint(1, 11)):
        if rng.random() < 0.12:
            major, minor = major + 1, 0
        else:
            minor += 1
        versions.append(f"{major}.{minor}")
    return versions


def simulated_store(seed=STORE["seed"], documents=STORE["documents"]):
    """A store of documents with their histories, each written in a mixed
    order: a list of (name, versions oldest first, entries as stored)."""
    rng = random.Random(seed)
    store = []
    for number in range(documents):
        versions = history(rng)
        entries = [{"doc": f"d{number}", "version": version, "text": f"text of {version}"} for version in versions]
        random.Random(number).shuffle(entries)
        store.append((f"d{number}", versions, entries))
    return store
