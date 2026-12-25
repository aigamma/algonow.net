"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent grouping of hits by section (sorted by a tuple and
grouped by smallest rank, where the lesson leans on the order of a
dictionary), and seeded random help centers with hits."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "parent_retrieval"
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


def ranked(hits, k):
    """The k best hits as (rank, hit), by score and then by the place they
    came in, so that equal scores keep their order."""
    order = sorted(range(len(hits)), key=lambda place: (-hits[place][2], place))[:k]
    return [(rank, hits[place]) for rank, place in enumerate(order, start=1)]


def grouped(hits, k):
    """Sections of the k best hits as a list of (section, ranks), ordered by
    the smallest rank of each section."""
    ranks = {}
    for rank, (name, _, _) in ranked(hits, k):
        ranks[name] = ranks.get(name, []) + [rank]
    return sorted(ranks.items(), key=lambda item: min(item[1]))


def by_total(hits, k):
    """Sections of the k best hits ordered by the total score of their hits,
    and then by their best rank."""
    return [name for name, ranks in sorted(grouped(hits, k), key=lambda item: (-sum(hit[2] for rank, hit in ranked(hits, k) if hit[0] == item[0]), min(item[1])))]


def held_share(context, sections, answer):
    """The part of the answer's section that a context holds."""
    return sum(1 for sentence in sections[answer] if sentence in context) / len(sections[answer])


def random_case(rng):
    """A help center of a few sections, a question whose answer is one whole
    section, and the hits of a retriever that is good and not perfect: the
    sentences of the answer score higher on average, with noise, and no two
    scores are equal."""
    sections = {}
    for number in range(rng.randint(3, 7)):
        sections[f"s{number}"] = [f"s{number} sentence {index}" for index in range(rng.randint(2, 6))]
    answer = rng.choice(sorted(sections))
    scores = set()
    hits = []
    for name, sentences in sections.items():
        for index in range(len(sentences)):
            score = round((0.55 if name == answer else 0.35) + rng.uniform(-0.3, 0.3), 4)
            while score in scores:
                score = round(score + 0.0001, 4)
            scores.add(score)
            hits.append((name, index, score))
    rng.shuffle(hits)
    return sections, hits, answer
