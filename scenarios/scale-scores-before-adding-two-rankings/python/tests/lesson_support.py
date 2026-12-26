"""Shared by the lesson's two test modules: run one file alone in an empty
directory, scaled lists and weighted sums worked out another way (in exact
fractions), seeded random lists, and simulated queries of two kinds: in the
words of the documents, where the keyword search is sure and the vector
search guesses, and in other words, where it is the other way round."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "score_fusion"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
QUERIES = {"seed": 5401, "queries": 600, "candidates": 60, "answers": 3, "listed": 20, "first": 5}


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


def exact(value):
    """A score as the exact fraction that its decimal writing names."""
    return Fraction(str(value))


def scaled_another_way(scores):
    """A list on the scale from 0 to 1, in exact fractions: the place of a
    score between the lowest and the highest one of its list."""
    if not scores:
        return {}
    ordered = sorted(exact(score) for score in scores.values())
    spread = ordered[-1] - ordered[0]
    return {name: Fraction(1) if spread == 0 else (exact(score) - ordered[0]) / spread for name, score in scores.items()}


def sum_another_way(lists, weights, scale=True):
    """The weighted sum of some lists in exact fractions, each list scaled
    first unless `scale` is false. A chunk that a list lacks gets 0 from it."""
    names = sorted({name for scores in lists for name in scores})
    prepared = [scaled_another_way(scores) if scale else {name: exact(score) for name, score in scores.items()} for scores in lists]
    return {name: sum(exact(weight) * scores.get(name, Fraction(0)) for scores, weight in zip(prepared, weights, strict=True)) for name in names}


def order_of(scores):
    """Names by falling score, and by name for equal scores."""
    return [name for name, score in sorted(scores.items(), key=lambda item: (-item[1], item[0]))]


def random_lists(rng, most=12):
    """Two lists over chunks from a small pool: a keyword score with no
    upper end, and a similarity between 0 and 1. Some chunks are in one
    list only."""
    pool = [f"k{number}" for number in range(most)]
    keyword = {name: round(rng.uniform(0.5, 25.0), 1) for name in rng.sample(pool, rng.randint(1, most))}
    vector = {name: round(rng.uniform(0.05, 0.95), 2) for name in rng.sample(pool, rng.randint(1, most))}
    return keyword, vector


def simulated_queries(seed=QUERIES["seed"], queries=QUERIES["queries"]):
    """Queries with the scores of two searches over sixty chunks, three of
    which answer the query. Every other query is in the words of the
    documents: its answering chunks stand far above the rest in the keyword
    score, and barely above them in the similarity. The others are in other
    words, and there it is the similarity that knows. Each search hands
    over its twenty best chunks."""
    rng = random.Random(seed)
    out = []
    for number in range(queries):
        in_the_words = number % 2 == 0
        keyword, vector = {}, {}
        for place in range(QUERIES["candidates"]):
            name = f"d{place:02d}"
            if place < QUERIES["answers"]:
                keyword_score = rng.gauss(12.0, 3.0) if in_the_words else rng.gauss(3.0, 2.5)
                similarity = rng.gauss(0.52, 0.08) if in_the_words else rng.gauss(0.76, 0.05)
            else:
                keyword_score = rng.gauss(2.5, 2.5)
                similarity = rng.gauss(0.45, 0.08)
            if keyword_score > 0.5:
                keyword[name] = round(keyword_score, 2)
            vector[name] = round(min(0.99, max(0.01, similarity)), 3)
        best = lambda scores: dict(sorted(scores.items(), key=lambda item: (-item[1], item[0]))[:QUERIES["listed"]])
        out.append({"in_the_words": in_the_words, "answers": [f"d{place:02d}" for place in range(QUERIES["answers"])], "keyword": best(keyword), "vector": best(vector)})
    return out


def answers_found(queries, scores_of, first=QUERIES["first"]):
    """Over all queries, how many answering chunks are among the first
    `first` of the scores that `scores_of` gives for a query; in all, and
    for the queries in the words of the documents."""
    in_all = in_the_words = 0
    for query in queries:
        top = order_of(scores_of(query))[:first]
        hits = sum(1 for name in query["answers"] if name in top)
        in_all += hits
        in_the_words += hits if query["in_the_words"] else 0
    return in_all, in_the_words


def reciprocal_ranks(keyword, vector, k=60):
    """Reciprocal rank fusion of the two lists: one over k plus the place, added."""
    total = {}
    for scores in (keyword, vector):
        for place, name in enumerate(order_of(scores), start=1):
            total[name] = total.get(name, 0.0) + 1 / (k + place)
    return total
