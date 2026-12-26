"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the chunks made another way, seeded tables of many sizes with
seeded questions about single cells, pages on which lines of prose come before
the table, and two rivals: the whole table as one chunk, and each row written
as a sentence with the names of its columns."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "table_chunks"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9601, "tables": 400, "size": 8, "questions": 2000}
NAMES = ["plan", "seats", "gigabytes", "euros", "region", "requests", "minutes", "tokens", "projects", "users", "days", "calls"]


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


def by_lines_another_way(lines, size):
    """Chunks of lines another way: each line goes to the chunk whose number
    is its place divided by the size."""
    chunks = {}
    for place, line in enumerate(lines):
        chunks.setdefault(place // size, []).append(line)
    return [chunks[number] for number in sorted(chunks)]


def with_header_another_way(lines, size, head=2, top=()):
    """Chunks of a table another way: each row goes to the chunk whose number
    is its place divided by the rows that fit, and then the header is put in
    front of each. `top` is put in front of that, for the practice variation."""
    fit = size - head - len(top)
    chunks = {}
    for place, row in enumerate(lines[head:]):
        chunks.setdefault(place // fit, []).append(row)
    return [list(top) + lines[:head] + chunks[number] for number in sorted(chunks)]


def holds_header(chunks, lines, head=2):
    """How many rows of a table are in a chunk that also holds the first line
    of its header, wherever in the chunk that line is."""
    count = 0
    for chunk in chunks:
        if lines[0] in chunk:
            count += sum(1 for row in lines[head:] if row in chunk)
    return count


def as_sentences(lines, head=2):
    """A rival: each row as one line that names its columns, such as
    "plan Team: seats 25, gigabytes 60, euros 99"."""
    def cells(line):
        return [cell.strip() for cell in line.split("|")[1:-1]]
    names = cells(lines[0])
    out = []
    for row in lines[head:]:
        values = cells(row)
        out.append(f"{names[0]} {values[0]}: " + ", ".join(f"{name} {value}" for name, value in zip(names[1:], values[1:])))
    return out


def table(rng, number):
    """One seeded table as lines: three to six columns with names of their
    own, and three to 120 rows: most tables are short, and a few are long."""
    columns = rng.sample(NAMES[1:], rng.randint(2, 5))
    draw = rng.random()
    count = rng.randint(3, 6) if draw < 0.35 else (rng.randint(7, 20) if draw < 0.75 else (rng.randint(21, 50) if draw < 0.93 else rng.randint(51, 120)))
    rows = [[f"item{number:03d}x{place:03d}"] + [str(rng.randint(0, 5000)) for _ in columns] for place in range(count)]
    names = ["name"] + columns
    widths = [max(len(names[place]), max(len(row[place]) for row in rows)) for place in range(len(names))]
    def line(cells):
        return "| " + " | ".join(cell.ljust(width) for cell, width in zip(cells, widths)) + " |"
    return [line(names), "|" + "|".join("-" * (width + 2) for width in widths) + "|"] + [line(row) for row in rows]


def tables(seed=RUN["seed"], count=RUN["tables"]):
    """All seeded tables: a list of tables, each a list of lines."""
    rng = random.Random(seed)
    return [table(rng, number) for number in range(count)]


def questions(all_tables, seed=RUN["seed"] + 1, count=RUN["questions"]):
    """Seeded questions about one cell each: (the table, the row). A question
    can be answered from a chunk that holds the row and the names of the
    columns."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        number = rng.randrange(len(all_tables))
        out.append((number, rng.randrange(2, len(all_tables[number]))))
    return out


def pages(all_tables, seed=RUN["seed"] + 2):
    """Each table on a page of its own, after zero to seven lines of prose."""
    rng = random.Random(seed)
    return [[f"prose {number} line {place}" for place in range(rng.randint(0, 7))] + lines for number, lines in enumerate(all_tables)]
