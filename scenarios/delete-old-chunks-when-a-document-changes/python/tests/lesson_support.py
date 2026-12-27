"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded collection of documents that is edited week after week for a
year. The lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "chunk_sync"
FIXTURES = HERE.parent / "fixtures"

# The seeded collection: 200 documents of 2 to 7 chunks, and 52 weeks. In a week one document in ten is edited: it
# is cut short, made longer, or rewritten in place; one in a hundred is taken down; and in a week out of two, by
# chance, a new one is added. A chunk is 12 words, 6 of them from the 12 words of its document's topic. A question is 4 words of
# a chunk that is in the documents at the end of the year. All of it is made up: it shows how fast an index that is
# never cleaned fills with old text in one small collection, and not how fast any real one does.
RUN = {"seed": 14401, "documents": 200, "weeks": 52, "words": 400, "questions": 300, "top": 3}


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


def chunk_text(rng, topic):
    """A chunk of 12 words: 6 from the 12 words of the topic of its document, and 6 from anywhere."""
    words = [f"w{(topic * 7 + int(rng.random() * 12)) % RUN['words']:03d}" for _ in range(6)]
    return " ".join(words + [f"w{int(rng.random() * RUN['words']):03d}" for _ in range(6)])


@functools.lru_cache(maxsize=None)
def year(seed=RUN["seed"]):
    """The collection at the start and after each of the 52 weeks: a tuple of 53 dictionaries from the name of a
    document to its chunks."""
    rng = random.Random(seed)
    source = {f"d{place:03d}": [chunk_text(rng, place) for _ in range(2 + int(rng.random() * 6))] for place in range(RUN["documents"])}
    weeks = [{name: tuple(chunks) for name, chunks in source.items()}]
    for week in range(RUN["weeks"]):
        for name in list(source):
            roll, kind, topic = rng.random(), rng.random(), int(name[1:])
            if roll < 0.01:
                del source[name]
            elif roll < 0.11:
                chunks = source[name]
                if kind < 0.4 and len(chunks) > 1:
                    source[name] = [chunk_text(rng, topic) if rng.random() < 0.5 else text for text in chunks[:1 + int(rng.random() * (len(chunks) - 1))]]
                elif kind < 0.7:
                    source[name] = chunks + [chunk_text(rng, topic) for _ in range(1 + int(rng.random() * 2))]
                else:
                    source[name] = [chunk_text(rng, topic) if rng.random() < 0.5 else text for text in chunks]
        if rng.random() < 0.5:
            name = f"d{RUN['documents'] + week:03d}"
            source[name] = [chunk_text(rng, int(name[1:])) for _ in range(2 + int(rng.random() * 6))]
        weeks.append({name: tuple(chunks) for name, chunks in source.items()})
    return tuple(weeks)


@functools.lru_cache(maxsize=None)
def questions(seed=RUN["seed"]):
    """300 seeded questions: 4 words of a chunk that the documents have at the end of the year."""
    rng = random.Random(seed + 9)
    final = year(seed)[-1]
    names = sorted(final)
    asked = []
    for _ in range(RUN["questions"]):
        chunks = final[names[int(rng.random() * len(names))]]
        words = chunks[int(rng.random() * len(chunks))].split()
        asked.append(" ".join(words[int(rng.random() * 3)::3][:4]))
    return tuple(asked)


def live_keys(documents):
    """The names of the chunks that a collection has: what an index of it should hold, and nothing else."""
    return {f"{name}#{place}" for name, chunks in documents.items() for place in range(1, len(chunks) + 1)}
