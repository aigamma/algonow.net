"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the rule of a field made another way (with a Counter), seeded
tickets with two fields that give the label away, and a small classifier
that is trained on every field it is handed."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "label_leak"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8201, "tickets": 20000}
HONEST = ["channel", "plan", "region", "words"]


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


def rule_another_way(records, field, label):
    """The rule of a field another way: a Counter for each value, and of
    the labels that it counts equally often the first in the alphabet."""
    counts = {}
    for record in records:
        counts.setdefault(record[field], Counter())[record[label]] += 1
    return {value: min(counter, key=lambda one: (-counter[one], one)) for value, counter in counts.items()}


def right_another_way(fit, held, field, label):
    """How many held back records one field gets right, another way."""
    rule = rule_another_way(fit, field, label)
    fallback = min(Counter(record[label] for record in fit).items(), key=lambda item: (-item[1], item[0]))[0]
    return sum(1 for record in held if rule.get(record[field], fallback) == record[label])


def tickets(count=RUN["tickets"], seed=RUN["seed"]):
    """Seeded tickets. Whether a ticket is escalated depends on its plan,
    a little on its channel and on its length in words, and not on its
    region. resolved_by is filled in after the decision: an engineer
    closes 97 in 100 escalated tickets and 2 in 100 of the others.
    incident_id is filled for 85 in 100 escalated tickets and for 1 in
    100 of the others, with an id that no other ticket has."""
    rng = random.Random(seed)
    out = []
    for number in range(count):
        plan = rng.choices(["free", "pro", "team"], [5, 3, 2])[0]
        channel = rng.choice(["email", "chat", "web"])
        words = rng.choice(["short", "medium", "long"])
        chance = {"free": 0.14, "pro": 0.30, "team": 0.58}[plan] + {"email": 0.0, "chat": -0.04, "web": 0.05}[channel] + {"short": -0.05, "medium": 0.0, "long": 0.08}[words]
        escalated = rng.random() < chance
        out.append({"id": f"t{number:05d}", "channel": channel, "plan": plan, "region": rng.choice(["amer", "emea", "apac", "latam"]), "words": words,
                    "resolved_by": "engineer" if rng.random() < (0.97 if escalated else 0.02) else "agent",
                    "incident_id": f"i-{number:05d}" if rng.random() < (0.85 if escalated else 0.01) else "",
                    "escalated": "yes" if escalated else "no"})
    return out


def bayes_fit(records, fields, label):
    """A small classifier of the naive Bayes kind: for each label how
    often it occurs, and for each field how often each value goes with
    each label."""
    labels = Counter(record[label] for record in records)
    seen = {field: {one: Counter() for one in labels} for field in fields}
    values = {field: set() for field in fields}
    for record in records:
        for field in fields:
            seen[field][record[label]][record[field]] += 1
            values[field].add(record[field])
    return {"labels": labels, "seen": seen, "values": values, "fields": fields, "total": len(records)}


def bayes_right(model, records, label):
    """How many records the classifier gets right. A value it has never
    seen counts as one more possible value of its field."""
    count = 0
    for record in records:
        best = None
        for one in sorted(model["labels"]):
            score = math.log(model["labels"][one] / model["total"])
            for field in model["fields"]:
                score += math.log((model["seen"][field][one][record[field]] + 1) / (model["labels"][one] + len(model["values"][field]) + 1))
            if best is None or score > best[0]:
                best = (score, one)
        if best[1] == record[label]:
            count += 1
    return count
