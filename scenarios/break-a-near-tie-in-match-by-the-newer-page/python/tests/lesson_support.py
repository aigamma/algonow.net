"""Shared by the lesson's tests: where the files are, how to run one alone,
the ranking of the rule made another way, and a seeded world of questions
whose right page is known."""
import pathlib
import random
import subprocess
import sys
import tempfile
from datetime import date, timedelta

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "near_tie"
FIXTURES = HERE.parent / "fixtures"

TODAY = date(2026, 12, 1)
RUN = {"seed": 10801, "questions": 2000, "changing": 0.6}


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


def ranked_another_way(found, margin, day=lambda chunk: chunk[1]):
    """The order of the rule from its definition, with one min for each
    place: of the chunks that are left, those whose match is within `margin`
    of the best are near ties; the next one is the newest of them, then the
    better match, then the one that was found first. A chunk is a tuple
    with the page first and the match last; `day` gives the day that counts."""
    left = list(enumerate(found))
    out = []
    while left:
        top = max(chunk[-1] for place, chunk in left)
        near = [(place, chunk) for place, chunk in left if round(top - chunk[-1], 9) <= margin]
        pick = min(near, key=lambda item: (-day(item[1]).toordinal(), -item[1][-1], item[0]))
        out.append(pick[1])
        left.remove(pick)
    return out


def world(seed=RUN["seed"], count=RUN["questions"], changing=RUN["changing"]):
    """Seeded questions as (kind, chunks, right). A chunk is (page,
    published, reviewed, match), and `right` is the page that holds the
    answer of today.

    A changing question is about a fact that release notes have stated one
    to four times: the newest note is right, the older ones are 100 to 600
    days older each, and all of them match alike, between 0.70 and 0.90.
    With them come an old guide that matches less and two fresh notes about
    something else. An evergreen question is answered by an old guide that
    matches between 0.75 and 0.95; 6 guides in 10 were reviewed within the
    last year; with it come two or three notes about something else, up to
    700 days old, that match between 0.35 and 0.70. Only random() is drawn
    from, whose sequence for a seed Python guarantees."""
    rng = random.Random(seed)

    def between(low, high):
        return low + (high - low) * rng.random()

    def day(age):
        return TODAY - timedelta(days=int(age))

    out = []
    for _ in range(count):
        chunks = []
        if rng.random() < changing:
            kind, right = "changing", "note 0"
            notes = 1 + int(rng.random() * 4)
            age = between(1, 700)
            for place in range(notes):
                chunks.append((f"note {place}", day(age), None, round(between(0.70, 0.90), 3)))
                age += between(100, 600)
            chunks.append(("guide", day(between(600, 1800)), None, round(between(0.45, 0.70), 3)))
            for place in range(2):
                chunks.append((f"other {place}", day(between(1, 120)), None, round(between(0.30, 0.60), 3)))
        else:
            kind, right = "evergreen", "guide"
            reviewed = day(between(1, 365)) if rng.random() < 0.6 else None
            chunks.append(("guide", day(between(400, 1800)), reviewed, round(between(0.75, 0.95), 3)))
            for place in range(2 + int(rng.random() * 2)):
                chunks.append((f"other {place}", day(between(1, 700)), None, round(between(0.35, 0.70), 3)))
        order = list(range(len(chunks)))
        for place in range(len(order) - 1, 0, -1):
            other = int(rng.random() * (place + 1))
            order[place], order[other] = order[other], order[place]
        out.append((kind, [chunks[place] for place in order], right))
    return out


def plain(chunks):
    """Chunks as the worked example has them: without the day of the review."""
    return [(page, published, match) for page, published, reviewed, match in chunks]
