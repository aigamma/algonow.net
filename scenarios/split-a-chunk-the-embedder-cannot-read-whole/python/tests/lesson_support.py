"""Shared by the lesson's tests: where the files are, how to run one alone,
the embedder, the match, the pieces, and the search made another way, and
a seeded set of chunks with questions. The lesson files do not import this
module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "embed_limit"
FIXTURES = HERE.parent / "fixtures"

# The seeded chunks: 300 of them, in 40 topics, with 1 to 6 sentences of 8
# to 14 words each. A sentence has two words of its own, two words of its
# topic, and common words; the first sentence of a chunk names the subject
# of the chunk, and a later sentence names it again with a chance of one
# in four. A question asks about one sentence: it has one or two of the
# words of that sentence alone, one word of the topic, one common word,
# and with a chance of one in two the subject of the chunk. All of this is
# made up, and so is the embedder of the lesson, which knows words and no
# meanings.
RUN = {"seed": 12601, "chunks": 300, "topics": 40, "questions": 1500, "subject": 0.5}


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


def plain(text):
    """The words of a text another way: every character that is not a letter or a digit ends a word."""
    return "".join(character if character.isalnum() else " " for character in text.lower()).split()


def vector_another_way(words, limit, stop):
    """What the stand-in embedder holds of a list of words: the words at the first `limit` places that are not stop words."""
    return frozenset(word for place, word in enumerate(words) if place < limit and word not in stop)


def match_another_way(asked, vector):
    """The cosine of two sets, from a sum over the words of the first and two square roots."""
    if not asked or not vector:
        return 0.0
    return sum(1 for word in asked if word in vector) / (math.sqrt(len(asked)) * math.sqrt(len(vector)))


def pieces_another_way(text, limit):
    """Whole sentences packed into pieces, from the lengths of the sentences: a piece takes sentences for as long
    as they fit."""
    sentences = [plain(sentence) for sentence in text.split(". ")]
    groups, start = [], 0
    while start < len(sentences):
        end, total = start, 0
        while end < len(sentences) and total + len(sentences[end]) <= limit:
            total += len(sentences[end])
            end += 1
        if end == start:
            raise ValueError("a sentence that does not fit")
        groups.append([word for sentence in sentences[start:end] for word in sentence])
        start = end
    return [group for group in groups if group]


def search_another_way(question, index, limit, stop):
    """The best match from a sorted list: the highest score, and of equal scores the vector that comes first."""
    asked = vector_another_way(plain(question), limit, stop)
    scored = sorted((-match_another_way(asked, vector), place) for place, (name, vector) in enumerate(index))
    return index[scored[0][1]][0] if scored and scored[0][0] < 0 else None


def cut_every(words, limit):
    """The cut that comes to mind first: a new piece every `limit` words, whatever is left at the end."""
    return [words[start:start + limit] for start in range(0, len(words), limit)]


def shuffled(rng, items):
    """A seeded order, drawn from random() alone."""
    order = list(items)
    for place in range(len(order) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        order[place], order[other] = order[other], order[place]
    return order


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"], chunks=RUN["chunks"], topics=RUN["topics"], long_share=0.0):
    """Seeded chunks: for each a name, its text, and the lengths of its sentences. With `long_share`, that share
    of the sentences has 22 to 35 words, which is more than the embedder of the lesson reads."""
    rng = random.Random(seed)
    out = []
    for number in range(chunks):
        topic = int(rng.random() * topics)
        sentences = []
        for place in range(1 + int(rng.random() * 6)):
            length = 8 + int(rng.random() * 7)
            if rng.random() < long_share:
                length = 22 + int(rng.random() * 14)
            words = [f"f{number}x{place}a", f"f{number}x{place}b"]
            if place == 0 or rng.random() < 0.25:
                words.append(f"s{number}")
            for _ in range(2):
                words.append(f"t{topic}w{int(rng.random() * 8)}")
            while len(words) < length:
                words.append(f"c{int(rng.random() * 40)}")
            sentences.append(shuffled(rng, words))
        text = ". ".join(" ".join(sentence) for sentence in sentences) + "."
        out.append((f"p{number}", text, tuple(len(sentence) for sentence in sentences), topic))
    return tuple(out)


@functools.lru_cache(maxsize=None)
def questions(seed=RUN["seed"] + 1, count=RUN["questions"], subject=RUN["subject"], world_seed=RUN["seed"], long_share=0.0):
    """Seeded questions: for each its text, the name of the chunk that answers it, and where the sentence that
    answers it begins and ends in that chunk, counted in words."""
    chunks = world(world_seed, long_share=long_share)
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        number = int(rng.random() * len(chunks))
        name, text, lengths, topic = chunks[number]
        place = int(rng.random() * len(lengths))
        words = [f"f{number}x{place}a"]
        if rng.random() < 0.5:
            words.append(f"f{number}x{place}b")
        words.append(f"t{topic}w{int(rng.random() * 8)}")
        words.append(f"c{int(rng.random() * 40)}")
        if rng.random() < subject:
            words.append(f"s{number}")
        before = sum(lengths[:place])
        out.append((" ".join(words), name, before, before + lengths[place]))
    return tuple(out)
