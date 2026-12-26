"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the capped list found another way (the best chunks of every
document first, and then the best of that pool), seeded random lists of
scored chunks, and simulated queries in which one long document matches
the words of every question."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "document_cap"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
QUERIES = {"seed": 6001, "queries": 500, "k": 5}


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


def ids_of(chunks):
    return [chunk["id"] for chunk in chunks]


def order(chunk):
    return (-chunk["score"], chunk["id"])


def pool(scored, cap):
    """The `cap` best chunks of every document, all together."""
    by_document = {}
    for chunk in scored:
        by_document.setdefault(chunk["document"], []).append(chunk)
    return [chunk for chunks in by_document.values() for chunk in sorted(chunks, key=order)[:cap]]


def capped_another_way(scored, k, cap):
    """The capped list found another way: take the `cap` best chunks of
    every document first, and then the k best of that pool. No walk, and no
    counting as it goes."""
    return ids_of(sorted(pool(scored, cap), key=order)[:k])


def filled_another_way(scored, k, cap):
    """The capped list with its free places filled, another way: the capped
    list, and then the best of everything else for the places left."""
    capped = set(capped_another_way(scored, k, cap))
    rest = sorted([chunk for chunk in scored if chunk["id"] not in capped], key=order)
    chosen = [chunk for chunk in scored if chunk["id"] in capped] + rest[:k - len(capped)]
    return ids_of(sorted(chosen, key=order))


def random_scored(rng, most=14):
    """Up to `most` chunks from a few documents, with scores from a small
    set, so that equal scores and crowded documents are common."""
    scored = []
    for number in range(rng.randint(0, most)):
        document = rng.choice(["a", "a", "a", "b", "b", "c", "d"])
        scored.append({"id": f"{document}#{number:02d}", "document": document, "score": rng.choice([0.9, 0.8, 0.8, 0.7, 0.6, 0.6, 0.5])})
    return scored


def simulated_queries(seed=QUERIES["seed"], queries=QUERIES["queries"]):
    """Queries with their scored chunks and the ids of the chunks that
    answer. Every query has one long document with ten chunks that match
    its words, with scores between 0.60 and 0.85, and five short documents
    with three chunks each, between 0.35 and 0.80. For seven queries in
    ten the answer lies in two chunks of two short documents, which score
    between 0.68 and 0.84. For the other three the answer is a procedure
    of three chunks in the long document itself, between 0.75 and 0.88.
    Returns (scored, answers, kind) with the kind 'spread' or 'one document'."""
    rng = random.Random(seed)
    out = []
    for _ in range(queries):
        scored = [{"id": f"long#{number:02d}", "document": "long", "score": round(rng.uniform(0.60, 0.85), 3)} for number in range(10)]
        for name in ("s1", "s2", "s3", "s4", "s5"):
            scored += [{"id": f"{name}#{number}", "document": name, "score": round(rng.uniform(0.35, 0.80), 3)} for number in range(3)]
        if rng.random() < 0.7:
            kind = "spread"
            answers = [f"{name}#0" for name in rng.sample(["s1", "s2", "s3", "s4", "s5"], 2)]
            low, high = 0.68, 0.84
        else:
            kind = "one document"
            answers = ["long#00", "long#01", "long#02"]
            low, high = 0.75, 0.88
        for chunk in scored:
            if chunk["id"] in answers:
                chunk["score"] = round(rng.uniform(low, high), 3)
        rng.shuffle(scored)
        out.append((scored, answers, kind))
    return out
