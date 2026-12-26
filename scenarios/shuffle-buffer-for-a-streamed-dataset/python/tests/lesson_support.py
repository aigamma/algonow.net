"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a random generator that writes down what it drew, the buffer
replayed from those draws another way, a stream that counts what was taken
from it, files read in turn another way, and the large stream of the
measurement."""
import itertools
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "shuffle_buffer"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
LARGE = {"labels": "bor", "tickets": 1000, "batch": 32, "seeds": 20}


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


class Recording(random.Random):
    """A random generator that draws what random.Random draws for the same
    seed, and writes down every spot it was asked for and the order its
    shuffle left: for each place of the shuffled list, where that item stood
    before."""

    def __init__(self, seed):
        super().__init__(seed)
        self.spots = []
        self.order = None

    def randrange(self, *args):
        value = super().randrange(*args)
        self.spots.append(value)
        return value

    def shuffle(self, items):
        before = list(items)
        super().shuffle(items)
        self.order = [before.index(item) for item in items]


def replayed(items, size, spots, order):
    """The buffer written another way, as lists that are cut and joined, with
    the draws given: the spot for each ticket that goes out while the stream
    still runs, and the order of what is left."""
    held = list(items[:size])
    out = []
    for position, item in enumerate(items[size:]):
        spot = spots[position]
        out.append(held[spot])
        held = held[:spot] + [item] + held[spot + 1:]
    return out + [held[index] for index in (order if order is not None else [])]


def counting(items, pulled):
    """A stream that counts in pulled[0] how many items were taken from it."""
    for item in items:
        pulled[0] += 1
        yield item


def in_turn(files):
    """Files read in turn, written with the standard library: columns of the
    files, with the gaps of the shorter ones left out."""
    gap = object()
    return [item for column in itertools.zip_longest(*files, fillvalue=gap) for item in column if item is not gap]


def large_files():
    """Three files of a thousand tickets, one label in each."""
    return [[f"{label}{number}" for number in range(LARGE["tickets"])] for label in LARGE["labels"]]


def first_batch_with(label, stream, size, batches, labels_of):
    """The number of the first batch that holds a ticket of the label."""
    for number, batch in enumerate(batches(stream, size), start=1):
        if label in labels_of(batch):
            return number
    return None
