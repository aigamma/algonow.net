"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent reading of a page that keeps the open heading of
each level in a dictionary (where the lesson keeps a list and deletes from
it), an independent grouping of lines into paragraphs, an independent
word-overlap score, seeded random pages, and seeded pages in which several
regions hold twin paragraphs."""
import itertools
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "heading_chunks"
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


def kind(line):
    return "heading" if line.startswith("#") else ("text" if line.strip() else "empty")


def level_of(line):
    return len(re.match(r"#*", line).group())


def paths(lines):
    """The path of headings that is open after every line, from a dictionary
    that holds the open heading of each level."""
    open_at = {}
    result = []
    for line in lines:
        if kind(line) == "heading":
            level = min(level_of(line), len(open_at) + 1)        # a heading that skips a level sits right under the last one
            open_at = {depth: title for depth, title in open_at.items() if depth < level}
            open_at[level] = line[level_of(line):].strip()
        result.append([open_at[depth] for depth in sorted(open_at)])
    return result


def line_chunks(text):
    """One chunk for each line of text, with the path that is open there."""
    lines = text.split("\n")
    return [(path, line.strip()) for line, path in zip(lines, paths(lines)) if kind(line) == "text"]


def grouped_chunks(text):
    """One chunk for each run of text lines, with the path that is open at
    its first line."""
    lines = text.split("\n")
    open_paths = paths(lines)
    chunks = []
    position = 0
    for what, run in itertools.groupby(lines, key=kind):
        run = list(run)
        if what == "text":
            chunks.append((open_paths[position], " ".join(line.strip() for line in run)))
        position += len(run)
    return chunks


def word_set(text):
    """The words of a text: every run of characters that starts and ends with
    a character that is neither space nor one of . , : ? >"""
    return set(re.findall(r"[^\s.,:?>]+(?:[.,:?>]+[^\s.,:?>]+)*", text.lower()))


def shared(question, text):
    """How many different words a question and a text share."""
    return len(word_set(question) & word_set(text))


def first_best(question, texts):
    """The first text with the highest score, found with a plain loop."""
    winner, top = 0, -1
    for number, text in enumerate(texts):
        score = shared(question, text)
        if score > top:
            winner, top = number, score
    return winner


TITLES = ["Billing", "Access", "Refunds", "Invoices", "Europe", "Japan", "Plans", "Seats", "Trials", "Limits", "United States"]
SENTENCES = ["Refunds reach your card within 5 working days.", "A plan holds up to 20 seats.", "A trial lasts 14 days.",
             "Invoices are issued on day 28 of each month.", "Reset your password from the sign-in page.", "Why: it is the law.",
             "Seats, plans, and trials: see below.", "Is a refund late? Write to us.", "Weekends do not count."]


def random_page(rng, apart=False):
    """A page of up to fourteen lines: headings of levels one to four in any
    order (so some skip a level), lines of text, lines that are empty or
    only spaces, and sometimes text above the first heading. With `apart`,
    no two lines of text touch, so every paragraph is one line long."""
    lines = []
    for _ in range(rng.randint(0, 14)):
        roll = rng.random() if lines or rng.random() < 0.2 else 0.0    # four pages in five open with a heading
        if roll < 0.35:
            lines.append("#" * rng.randint(1, 4) + rng.choice([" ", "  "]) + rng.choice(TITLES) + rng.choice(["", " "]))
        elif roll < 0.5:
            lines.append(rng.choice(["", "   "]))
        else:
            if apart and lines and kind(lines[-1]) == "text":
                lines.append("")
            lines.append(rng.choice(["", "  "]) + rng.choice(SENTENCES) + rng.choice(["", " "]))
    return "\n".join(lines) + ("\n" if lines and rng.random() < 0.7 else "")


REGIONS = ["Canada", "Brazil", "Japan", "Kenya", "Norway", "Chile"]
TOPICS = {"Refunds": "Refunds reach your card within {n} working days.", "Invoices": "Invoices are issued on day {n} of each month.",
          "Trials": "A trial lasts {n} days.", "Seats": "A plan holds up to {n} seats."}
ASKS = {"Refunds": "How long do refunds take in {region}?", "Invoices": "When are invoices issued in {region}?",
        "Trials": "How long is a trial in {region}?", "Seats": "How many seats does a plan hold in {region}?"}


def twin_page(rng):
    """A page with a few regions that each hold the same topics, in
    paragraphs that differ in one number, and a question for every paragraph
    with the number of the chunk that answers it."""
    regions = rng.sample(REGIONS, rng.randint(2, 5))
    topics = rng.sample(sorted(TOPICS), rng.randint(2, 4))
    lines = ["# Billing"]
    questions = []
    for region in regions:
        lines.append(f"## {region}")
        for topic in topics:
            lines.append(f"### {topic}")
            lines.append(TOPICS[topic].format(n=rng.randint(2, 60)))
            questions.append((ASKS[topic].format(region=region), len(questions)))
    return "\n".join(lines) + "\n", questions, len(regions)
