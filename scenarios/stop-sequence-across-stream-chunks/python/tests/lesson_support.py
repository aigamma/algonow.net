"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the expected result as a plain cut of the whole text (no stream at
all), an observer that records what was sent after each chunk, and seeded
random streams over a tiny alphabet, where near misses are common."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "stream_stop"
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


def cut(text, stops):
    """The whole text up to the earliest stop sequence in it, or all of it."""
    positions = [text.find(stop) for stop in stops if stop in text]
    return text[:min(positions)] if positions else text


def observe(stream, chunks, stop):
    """Drive a streaming function one chunk at a time. Returns, for every chunk
    that was read, the pieces sent after it; and how many chunks were read."""
    read = []

    def feed():
        for chunk in chunks:
            read.append(chunk)
            yield chunk

    sent_after = [[] for _ in chunks]
    for piece in stream(feed(), stop):
        sent_after[len(read) - 1].append(piece)
    return sent_after[:len(read)], len(read)


def split_at(text, cuts):
    """The text cut into chunks at the given positions."""
    edges = [0] + sorted(cuts) + [len(text)]
    return [text[start:end] for start, end in zip(edges, edges[1:])]


def random_stream(rng):
    """A text of up to thirty characters over a, b, and c, a stop sequence of
    one to four of them, and a random way of cutting the text into chunks."""
    text = "".join(rng.choice("abc") for _ in range(rng.randint(0, 30)))
    stop = "".join(rng.choice("abc") for _ in range(rng.randint(1, 4)))
    cuts = [position for position in range(1, len(text)) if rng.random() < 0.4]
    return split_at(text, cuts), stop, text
