"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the key and the split made another way, the interval of Wilson for
a share, and a seeded training set and test set in which some test questions
are copies of training questions: word for word, with other capitals and
spacing, or with one word changed."""
import math
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "seen_unseen"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9101, "training": 1200, "test": 600, "leaked": 0.3, "seen_right": 0.97, "unseen_right": 0.70}
VERBS = ["reset", "rotate", "export", "archive", "rename", "share", "restore", "disable", "merge", "duplicate", "audit", "transfer", "schedule", "revoke", "preview", "tag",
         "lock", "publish", "import", "pause", "resume", "verify", "delete", "copy"]
SIZES = ["old", "new", "shared", "private", "default", "expired", "pending", "primary", "backup", "trial", "legacy", "nightly", "weekly", "public", "hidden", "signed",
         "draft", "final", "spare", "main"]
THINGS = ["key", "report", "workspace", "invoice", "token", "dashboard", "webhook", "role", "project", "template", "budget", "domain", "channel", "policy", "queue", "label",
          "ledger", "mailbox", "snapshot", "license", "catalog", "playbook", "roster", "voucher", "pipeline", "contract", "archive", "profile", "receipt", "schema"]
PLACES = ["billing", "settings", "console", "mobile", "admin", "importer", "sandbox", "portal", "desktop", "terminal", "browser", "tablet"]
TEAMS = ["ops", "sales", "support", "finance", "design", "research", "legal", "growth", "data", "platform", "security", "marketing"]
PATTERNS = ["How do I {verb} the {size} {thing}?", "Can I {verb} a {size} {thing} from {place}?", "Where is the {size} {thing} of the {team} team?", "Why did {place} {verb} my {thing}?",
            "What happens to a {size} {thing} when I {verb} it?", "Is the {thing} in {place} {size} for the {team} team?", "Who can {verb} the {thing} of the {team} team?", "Does {place} show the {size} {thing}?"]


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


def key_another_way(text):
    """The key another way, with patterns: everything that is no letter, no
    digit, and no space is taken out, and runs of spaces become one."""
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]|_", "", text.casefold())).strip()


def split_another_way(test, training):
    """The split another way: a dictionary from the key of every training
    question, and two filters."""
    known = {key_another_way(question): True for question in training}
    return [item for item in test if key_another_way(item[0]) in known], [item for item in test if key_another_way(item[0]) not in known]


def wilson(right, total, z=1.96):
    """The interval of Wilson for a share, at 95 percent."""
    share = right / total
    middle = (share + z * z / (2 * total)) / (1 + z * z / total)
    half = z * math.sqrt(share * (1 - share) / total + z * z / (4 * total * total)) / (1 + z * z / total)
    return middle - half, middle + half


def question(rng):
    """One question of the seeded sets, in one of eight patterns."""
    return rng.choice(PATTERNS).format(verb=rng.choice(VERBS), size=rng.choice(SIZES), thing=rng.choice(THINGS), place=rng.choice(PLACES), team=rng.choice(TEAMS))


def reworded(text):
    """A question with one word changed."""
    if " the " in text:
        return text.replace(" the ", " this ", 1)
    return text.replace("?", " now?")


def sets(seed=RUN["seed"], leaked=RUN["leaked"]):
    """A seeded training set, and a test set in which a share of the
    questions are copies of training questions: half of the copies word for
    word, three in ten with other capitals and spacing, and two in ten with
    one word changed. A copy is answered right 97 times in 100, and any
    other question 70 times in 100. Returns the training questions, the
    test items, and for each test item how it was made."""
    rng = random.Random(seed)
    training = []
    taken = set()
    while len(training) < RUN["training"]:
        one = question(rng)
        if one not in taken:
            taken.add(one)
            training.append(one)
    test, made = [], []
    while len(test) < RUN["test"]:
        if rng.random() < leaked:
            source = rng.choice(training)
            form = rng.random()
            if form < 0.5:
                kind, text = "word for word", source
            elif form < 0.8:
                kind, text = "other capitals", source.lower().replace("?", "").replace(" the ", "  the ", 1)
            else:
                kind, text = "one word changed", reworded(source)
            right = rng.random() < RUN["seen_right"]
        else:
            text = question(rng)
            if text in taken:
                continue
            taken.add(text)
            kind, right = "new", rng.random() < RUN["unseen_right"]
        test.append((text, right))
        made.append(kind)
    return training, test, made


def most_alike(text, bags):
    """The highest share of words that a question has in common with any of
    some sets of words."""
    mine = set(key_another_way(text).split())
    return max(len(mine & other) / len(mine | other) for other in bags)
