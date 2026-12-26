"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the id of a chunk made another way (the words fed to the hash
one by one), the verdict on a gold chunk found another way (by searching
the new chunks for the text itself), and a seeded set of documents that are
edited, with gold chunks named before the edit."""
import hashlib
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "chunk_ids"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
CORPUS = {"seed": 6601, "documents": 200, "gold_for_each": 10}
SUBJECTS = ["Orders", "Parcels", "Refunds", "Returns", "Invoices", "Accounts", "Gift cards", "Coupons", "Subscriptions", "Addresses"]
VERBS = ["ship", "arrive", "are paid", "are checked", "are sent", "can be changed", "are closed", "are counted", "expire", "are confirmed"]
ENDINGS = ["within two days", "on the account page", "by email", "at no cost", "once a month", "after a check", "to the card that was used",
           "on working days", "before noon", "in the order they came"]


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


def id_word_by_word(document, text, length=12):
    """The id of a chunk another way: the words of the text are fed to the
    hash one at a time, with one space between two of them, where the
    lesson joins them first and hashes once."""
    hasher = hashlib.sha256()
    first = True
    for word in text.split():
        if not first:
            hasher.update(b" ")
        hasher.update(word.encode("utf-8"))
        first = False
    return document + "-" + hasher.hexdigest()[:length]


def verdict_by_search(place, before, after, by_place):
    """What a gold chunk's id points at after the edit, another way. By
    place: the chunk at the same place, if there is one. By content: the
    text itself is searched for among the new chunks."""
    text = before[place]
    if by_place:
        if place >= len(after):
            return "gone"
        return "same text" if after[place] == text else "another text"
    return "same text" if text in after else "gone"


def sentence(rng, number):
    """A sentence that no other number gives."""
    return f"{rng.choice(SUBJECTS)} {rng.choice(VERBS)} {rng.choice(ENDINGS)}, rule {number}."


def corpus(seed=CORPUS["seed"], documents=CORPUS["documents"]):
    """`documents` documents of twenty to forty chunks, each with an edit:
    up to two chunks added, up to two changed, and up to one removed, at
    random places (a document in six is left as it is). Returns a list of
    (name, before, after, gold) where gold is CORPUS["gold_for_each"]
    places of chunks before the edit."""
    rng = random.Random(seed)
    out = []
    number = 0
    for index in range(documents):
        before = []
        for _ in range(rng.randint(20, 40)):
            number += 1
            before.append(sentence(rng, number))
        after = list(before)
        if rng.randrange(6) != 0:
            for _ in range(rng.randint(0, 2)):
                number += 1
                after.insert(rng.randint(0, len(after)), sentence(rng, number))
            for _ in range(rng.randint(0, 2)):
                number += 1
                after[rng.randrange(len(after))] = sentence(rng, number)
            if rng.randrange(2) == 0:
                del after[rng.randrange(len(after))]
        gold = sorted(rng.sample(range(len(before)), CORPUS["gold_for_each"]))
        out.append((f"doc{index:03d}", before, after, gold))
    return out
