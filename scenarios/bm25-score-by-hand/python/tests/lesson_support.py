"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent BM25 written from the formula (document frequencies
from sets, counts from list.count, no Counter), and seeded random corpora."""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from bm25_scoring.solution import CHUNKS, QUERY, bm25, tokenize, word_weights

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "bm25_scoring"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
K1 = 1.2
B = 0.75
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


def average_length_of(chunks):
    return sum(len(text.lower().split()) for text in chunks.values()) / len(chunks)


def oracle_parts(chunks, name, query_words, k1=K1, b=B):
    """Each query word's BM25 part for one chunk, straight from the formula:
    idf(word) * tf * (k1 + 1) / (tf + k1 * (1 - b + b * length / average)).
    A word the query repeats counts once per occurrence, into the same entry."""
    documents = {key: text.lower().split() for key, text in chunks.items()}
    average = sum(len(words) for words in documents.values()) / len(documents)
    words = documents[name]
    parts = {}
    for word in query_words:
        containing = len([key for key, tokens in documents.items() if word in set(tokens)])
        idf = math.log((len(documents) - containing + 0.5) / (containing + 0.5) + 1)
        tf = words.count(word)
        parts[word] = parts.get(word, 0.0) + idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(words) / average))
    return parts


def lesson_scores(k1=K1, b=B, weights=None):
    query_words = tokenize(QUERY)
    weights = weights or word_weights(CHUNKS, query_words)
    average = average_length_of(CHUNKS)
    return {name: bm25(text, query_words, weights, average, k1=k1, b=b) for name, text in CHUNKS.items()}


def random_corpus(rng):
    vocabulary = ["rotate", "api", "key", "billing", "webhook", "secret", "page", "the", "every", "limits", "owner", "invoice"]
    chunks = {}
    for index in range(rng.randint(1, 8)):
        chunks[f"chunk-{index}"] = " ".join(rng.choice(vocabulary) for _ in range(rng.randint(1, 30)))
    query_words = [rng.choice(vocabulary + ["absent"]) for _ in range(rng.randint(1, 4))]
    return chunks, query_words
