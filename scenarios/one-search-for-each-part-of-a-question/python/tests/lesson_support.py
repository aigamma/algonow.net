"""Shared by the lesson's tests: where the files are, how to run one alone,
a search and a taking of turns made another way, and a seeded handbook with
questions in two and three parts whose answers are known."""
import itertools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "question_parts"
FIXTURES = HERE.parent / "fixtures"

# The seeded handbook: 40 topics, each with 12 words of its own and 3 to 6
# chunks. A chunk is 9 of its topic's words and 5 of 40 words that every
# topic uses. One chunk of each topic answers the question about it. A part
# of a question is some words of the chunk that answers it, and one common
# word: 5 to 7 words for the first part of a question, 3 or 4 for the second.
# The whole question is its parts written one after the other. All of these
# numbers are made up.
RUN = {"seed": 11401, "topics": 40, "own": 12, "common": 40, "chunk_own": 9, "chunk_common": 5, "questions": 1000, "room": 4}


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


def match_another_way(query, text):
    """The match made from two lists of counts: every word of either text is
    a place, with 1 where the text has the word and 0 where not, and the
    match is the cosine of the two lists."""
    def clean(given):
        return {word.strip(".,?!:;") for word in given.lower().split()} - {""}
    asked, there = clean(query), clean(text)
    places = sorted(asked | there)
    first = [1 if word in asked else 0 for word in places]
    second = [1 if word in there else 0 for word in places]
    norm = math.sqrt(sum(first)) * math.sqrt(sum(second))
    return sum(a * b for a, b in zip(first, second)) / norm if norm else 0.0


def turns_another_way(lists, k):
    """The taking of turns made from rows: the first name of every list, then
    the second of every list, and so on, with a name kept only the first time
    it comes; but a list whose name was already taken moves up, so the rows
    are made again after every name that is dropped."""
    queues = [list(names) for names in lists]
    taken = []
    while len(taken) < k and any(queues):
        for queue in queues:
            while queue and queue[0] in taken:
                queue.pop(0)
            if queue and len(taken) < k:
                taken.append(queue.pop(0))
    return taken


def draw(rng, items, count):
    """`count` of the items, without one twice, in a seeded order."""
    left = list(items)
    picked = []
    while left and len(picked) < count:
        picked.append(left.pop(int(rng.random() * len(left))))
    return picked


def handbook(seed=RUN["seed"], least_chunks=3, most_chunks=6):
    """The seeded chunks by name, the name of the chunk that answers each
    topic, and the words that every topic uses."""
    rng = random.Random(seed)
    common = [f"c{number:02d}" for number in range(RUN["common"])]
    chunks, answer = {}, {}
    for topic in range(RUN["topics"]):
        own = [f"t{topic:02d}w{number:02d}" for number in range(RUN["own"])]
        count = least_chunks + int(rng.random() * (most_chunks - least_chunks + 1))
        for place in range(count):
            name = f"k{topic:02d}.{place}"
            chunks[name] = " ".join(draw(rng, own, RUN["chunk_own"]) + draw(rng, common, RUN["chunk_common"]))
            if place == 0:
                answer[topic] = name
    return rng, chunks, answer, common


def part_about(rng, chunks, answer, topic, length, common):
    """A part of a question: words of the chunk that answers it, and one
    common word."""
    own = [word for word in chunks[answer[topic]].split() if word.startswith("t")]
    return " ".join(draw(rng, own, length - 1) + [common[int(rng.random() * len(common))]])


def questions(count=RUN["questions"], parts=2, **kwargs):
    """The seeded handbook and `count` questions: each a list of parts and
    the list of the chunks that answer them. The first part is the longest."""
    rng, chunks, answer, common = handbook(**kwargs)
    lengths = {2: ((5, 7), (3, 4)), 3: ((6, 6), (4, 4), (3, 3))}[parts]
    asked = []
    for _ in range(count):
        topics = draw(rng, range(RUN["topics"]), parts)
        texts = []
        for topic, (low, high) in zip(topics, lengths):
            texts.append(part_about(rng, chunks, answer, topic, low + int(rng.random() * (high - low + 1)), common))
        asked.append((texts, [answer[topic] for topic in topics]))
    return chunks, asked


def turns_with_givers(lists, k):
    """The turns once more, and for each name that is taken the number of
    the list that gave it."""
    taken, givers = [], []
    places = [0] * len(lists)
    moved = True
    while len(taken) < k and moved:
        moved = False
        for which, names in enumerate(lists):
            while places[which] < len(names) and names[places[which]] in taken:
                places[which] += 1
            if places[which] < len(names) and len(taken) < k:
                taken.append(names[places[which]])
                givers.append(which)
                places[which] += 1
                moved = True
    return taken, givers


def best_of_all(lists, k, key):
    """A rival: the k best matches of all the lists together, each chunk
    with the best match that it has in any list."""
    best = {}
    for found in lists:
        for name, score in found:
            if name not in best or score > best[name]:
                best[name] = score
    return [name for name, score in sorted(best.items(), key=key)[:k]]


def one_after_the_other(lists, k):
    """Another rival: the whole first list, then the second."""
    taken = []
    for found in lists:
        for name, score in found:
            if name not in taken and len(taken) < k:
                taken.append(name)
    return taken
