"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a source that fails after some records, what a file holds when a
write is cut at a given byte (found another way, with no writer at all), and
a seeded year of nightly runs."""
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "atomic_write"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
NIGHTS = {"seed": 5801, "nights": 365, "first": 40, "more_each_night": 5, "fails_one_in": 20}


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


def failing(records, after):
    """A source that hands out `after` records and then goes away. With
    None it hands out all of them."""
    for place, record in enumerate(records):
        if place == after:
            raise ConnectionError("the source went away")
        yield record


def as_bytes(records):
    """The bytes of a complete file of these records: one JSON object on
    each line, as the lesson writes them."""
    return "".join(json.dumps(record) + "\n" for record in records).encode("utf-8")


def what_a_cut_leaves(data, cut):
    """What a reader makes of a file that holds only the first `cut` bytes of
    `data`, found without any writer: 'whole' when every byte is there,
    'short and clean' when the cut fell between two lines, so that every
    line parses and nothing says that records are missing, and 'broken'
    when the last line is cut and does not parse. With the count of records
    that do parse."""
    text = data[:cut].decode("utf-8", errors="replace")
    lines = text.split("\n")
    last = lines.pop()
    records = 0
    for line in lines:
        json.loads(line)
        records += 1
    if cut == len(data):
        return "whole", records
    if last == "":
        return "short and clean", records
    return "broken", records


def random_records(rng, most=9):
    """Up to `most` records with text that needs care: quotes, a line break
    inside a value, and letters outside ASCII."""
    texts = ["refund", 'she said "no"', "two\nlines", "caf\u00e9", "\u65e5\u672c", "a, b", ""]
    return [{"id": f"r{number:02d}", "text": rng.choice(texts), "n": rng.randint(0, 9)} for number in range(rng.randint(0, most))]


def nightly_runs(seed=NIGHTS["seed"], nights=NIGHTS["nights"], first=NIGHTS["first"], more=NIGHTS["more_each_night"], fails_one_in=NIGHTS["fails_one_in"]):
    """One entry for each night: how many records the export has, and after
    how many the source goes away (None on a night that goes well). The
    set grows by `more` records a night, and the source fails on one night
    in `fails_one_in`, at a record chosen evenly."""
    rng = random.Random(seed)
    out = []
    for night in range(nights):
        records = first + more * night
        fails_after = rng.randrange(records) if rng.randrange(fails_one_in) == 0 else None
        out.append((records, fails_after))
    return out
