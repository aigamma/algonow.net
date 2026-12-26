"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the fate of every record found another way (one pass over the
records, each followed on its own), and seeded exports of tickets with their
labels."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "record_ledger"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7601, "tickets": 50000, "no_text": 0.02, "too_short": 0.03, "duplicate": 0.04, "no_label": 0.015, "edited": 0.03}
PRODUCTS = [("app", 0.45), ("web", 0.35), ("billing", 0.12), ("api", 0.08)]
WORDS = ["the", "page", "app", "button", "invoice", "login", "search", "export", "slow", "wrong", "missing", "twice", "after", "update", "cannot", "find", "open", "save", "print", "share"]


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


def fates(records, labels, shortest):
    """What becomes of every record, found in one pass: each record is
    asked the four questions in turn, and the first one that it fails is
    its fate. Returns {id: reason, or "written"}."""
    seen = set()
    out = {}
    for record in records:
        if not record["text"]:
            out[record["id"]] = "no text"
        elif len(record["text"].split()) < shortest:
            out[record["id"]] = "too short"
        elif record["text"] in seen:
            out[record["id"]] = "duplicate"
        else:
            seen.add(record["text"])
            out[record["id"]] = "written" if record["id"] in labels else "no label"
    return out


def fates_of(written, ledger):
    """The same, read off what a run returned."""
    out = {record["id"]: "written" for record in written}
    for row in ledger:
        for record, reason in row["dropped"]:
            out[record["id"]] = reason
    return out


def export(seed=RUN["seed"], count=RUN["tickets"], billing_labels=False):
    """A seeded export: `count` tickets of four products, some without a
    text, some too short, some with the text of an earlier ticket, and
    the labels. A ticket of any product lacks its label with a chance of
    1.5 in 100; and unless `billing_labels` is set, no ticket of the
    billing product has one. Returns (records, labels)."""
    rng = random.Random(seed)
    records = []
    labels = {}
    texts = []
    for number in range(count):
        product = rng.choices([name for name, share in PRODUCTS], weights=[share for name, share in PRODUCTS])[0]
        kind = rng.random()
        if kind < RUN["no_text"]:
            text = ""
        elif kind < RUN["no_text"] + RUN["too_short"]:
            text = " ".join(rng.choice(WORDS) for _ in range(rng.randint(1, 2)))
        elif kind < RUN["no_text"] + RUN["too_short"] + RUN["duplicate"] and texts:
            text = rng.choice(texts)
        else:
            text = " ".join(rng.choice(WORDS) for _ in range(rng.randint(4, 9))) + f" {number}"
            texts.append(text)
        record = {"id": f"k{number:05d}", "product": product, "text": text}
        records.append(record)
        missing = rng.random() < RUN["no_label"]
        label = rng.choice(["bug", "question"])
        if not missing and (billing_labels or product != "billing"):
            labels[record["id"]] = label
    return records, labels


def edits(records, seed=RUN["seed"] + 1):
    """The export with later versions of three tickets in a hundred, one
    or two for each, and the whole stream in a seeded random order, so
    that a later version can arrive before an earlier one. Returns (the
    stream, the number of later versions)."""
    rng = random.Random(seed)
    out = list(records)
    count = 0
    for record in records:
        if rng.random() < RUN["edited"]:
            for version in range(2, 2 + rng.randint(1, 2)):
                out.append(dict(record, text=record["text"] + " edited", version=version))
                count += 1
    rng.shuffle(out)
    return out, count


def newest_another_way(records):
    """The newest version of each ticket another way: the versions of
    each id are gathered, the highest is taken, and the tickets stand in
    the order in which their ids first appear. Returns (kept, the other
    versions as sorted (id, version) pairs)."""
    versions = {}
    for record in records:
        versions.setdefault(record["id"], []).append(record)
    kept = [max(group, key=lambda record: record.get("version", 1)) for group in versions.values()]
    kept_keys = {(record["id"], record.get("version", 1)) for record in kept}
    others = sorted((record["id"], record.get("version", 1)) for record in records if (record["id"], record.get("version", 1)) not in kept_keys)
    return kept, others
