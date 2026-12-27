"""Shared by the lesson's tests: where the files are, how to run one alone,
a seeded set of chunks and questions, the stand-in models made another way,
and a search that looks only at the vectors of the question's own model. The
lesson files do not import this module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "one_model"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 240 chunks of 14 made-up words from a list of 600, and
# 120 questions. A question is five words of its chunk and two words drawn
# from the whole list. About one chunk in six was edited after the move to
# the new model, and so has a vector of the new model. The two models are
# the stand-ins of the lesson: the same words, given different places. All
# of this is made up: it shows what happens when vectors of two models
# stand in one index, and not how well a real embedding model searches.
RUN = {"seed": 13201, "chunks": 240, "questions": 120, "words": 600, "length": 14, "edited": 0.18}
SYLLABLES = ("ka", "lo", "mi", "ret", "sun", "dor", "vel", "tam", "pri", "gan", "hul", "zef", "nok", "bir", "wex", "yot")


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


@functools.lru_cache(maxsize=None)
def corpus(seed=RUN["seed"], chunks=RUN["chunks"], questions=RUN["questions"]):
    """The seeded chunks as pages of a name and a text, the names of the ones that were edited after the move, and
    the questions, each with the name of its chunk."""
    rng = random.Random(seed)
    words = set()
    while len(words) < RUN["words"]:
        words.add("".join(SYLLABLES[int(rng.random() * len(SYLLABLES))] for _ in range(2 + int(rng.random() * 2))))
    words = sorted(words)
    pages = tuple((f"c{place + 1:03d}", " ".join(words[int(rng.random() * len(words))] for _ in range(RUN["length"]))) for place in range(chunks))
    edited = tuple(name for name, text in pages if rng.random() < RUN["edited"])
    asked = []
    for _ in range(questions):
        name, text = pages[int(rng.random() * chunks)]
        own = text.split()
        asked.append((" ".join([own[int(rng.random() * len(own))] for _ in range(5)] + [words[int(rng.random() * len(words))] for _ in range(2)]), name))
    return pages, edited, tuple(asked)


def firsts(ranked_for, asked, edited):
    """How many questions find their chunk first, of those whose chunk has an old vector and of those whose chunk
    has a new one, with the number of questions of each kind."""
    counts = {"old": [0, 0], "new": [0, 0]}
    for question, name in asked:
        kind = "new" if name in edited else "old"
        ranked = ranked_for(question)
        counts[kind][1] += 1
        if ranked and ranked[0][1] == name:
            counts[kind][0] += 1
    return counts


@functools.lru_cache(maxsize=None)
def measure(module, kind, seed=RUN["seed"]):
    """One way of searching the seeded chunks, with the functions of a lesson file. `before`: every chunk and every
    question under the old model. `shipped`: the index as the job left it, and questions under the new model.
    `after`: every chunk embedded again. `own`: only the vectors of the question's own model are compared."""
    pages, edited, asked = corpus(seed)
    index = module.as_built(list(pages), list(edited))
    if kind == "before":
        old = module.as_built(list(pages), [])
        return firsts(lambda question: module.by_the_rule(old, question, "old"), asked, edited)
    if kind == "shipped":
        return firsts(lambda question: module.as_shipped(index, question), asked, edited)
    if kind == "after":
        whole, count = module.embedded_again(index, module.NOW)
        return firsts(lambda question: module.by_the_rule(whole, question, module.NOW), asked, edited), count
    if kind == "own":
        own = [record for record in index if record["model"] == module.NOW]
        return firsts(lambda question: module.ranked(own, question, module.NOW), asked, edited), len(index) - len(own)
    raise ValueError(kind)


@functools.lru_cache(maxsize=None)
def part_way(module, share, seed=RUN["seed"]):
    """The practice variation on the seeded chunks: every chunk has an old vector, and the first `share` of the
    chunks have a new one beside it. The model that the search uses, and how many questions find their chunk."""
    pages, edited, asked = corpus(seed)
    done = [name for name, text in pages[:int(len(pages) * share)]]
    index = module.built(list(pages), done)
    found, model = 0, None
    for question, name in asked:
        ranked, model = module.search(index, question, module.ORDER)
        if ranked and ranked[0][1] == name:
            found += 1
    return model, found, len(done)


def embed_another_way(text, model, dims=256, mixers={"old": 31, "new": 37}):
    """The stand-in model from powers of its number: the place of a word is the sum of its letters, each times the
    number to the power of the letters after it."""
    vector = [0.0] * dims
    for word in text.split():
        vector[sum(ord(letter) * mixers[model] ** (len(word) - 1 - place) for place, letter in enumerate(word)) % dims] += 1.0
    return vector


def cosine_another_way(first, second):
    """The cosine from sums and two lengths."""
    if len(first) != len(second):
        raise ValueError("two vectors of different lengths")
    lengths = math.hypot(*first) * math.hypot(*second)
    return math.fsum(a * b for a, b in zip(first, second)) / lengths if lengths else 0.0


def ranked_another_way(index, question, model, embed):
    """The ranking with sorted and a key: the highest match first, and of equal matches the first name."""
    asked = embed(question, model)
    return sorted(((cosine_another_way(asked, record["vector"]), record["name"]) for record in index), key=lambda pair: (-pair[0], pair[1]))
