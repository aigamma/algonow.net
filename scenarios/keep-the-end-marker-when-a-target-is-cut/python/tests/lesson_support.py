"""Shared by the lesson's two test modules: run one file alone in an empty
directory, targets made another way (token by token, and sentence by
sentence), seeded replies of a teacher, and a small student that only counts
which token follows which."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "end_marker"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8301, "replies": 5000, "limit": 24, "written": 2000, "cap": 60}
WORDS = ["the", "your", "our", "team", "refund", "plan", "account", "page", "link", "email", "app", "sync", "export", "notes", "is", "was", "will", "can", "has", "sent",
         "fixed", "open", "check", "reset", "today", "soon", "again", "now", "and", "to", "for", "in", "on", "with", "before", "after"]
START = "<start>"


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


def target_another_way(reply, limit, end):
    """The target of the worked example another way: the words are taken
    one at a time, and the taking stops when only the place of the marker
    is left."""
    tokens = []
    for word in reply.split():
        if len(tokens) == limit - 1:
            break
        tokens.append(word)
    return tokens + [end]


def sentences_of(reply):
    """The words of a reply in sentences: a word that ends with a full
    stop, an exclamation mark, or a question mark closes one."""
    out = [[]]
    for word in reply.split():
        out[-1].append(word)
        if word[-1] in ".!?":
            out.append([])
    return [sentence for sentence in out if sentence]


def sentence_cut_another_way(reply, limit, end):
    """The target of the practice variation another way: whole sentences
    are added while they fit. A reply that fits is kept whole, and when
    not even the first sentence fits, the plain cut is kept."""
    words = reply.split()
    if len(words) <= limit - 1:
        return words + [end]
    tokens = []
    for sentence in sentences_of(reply):
        if sentence[-1][-1] not in ".!?" or len(tokens) + len(sentence) > limit - 1:
            break
        tokens += sentence
    return (tokens if tokens else words[:limit - 1]) + [end]


def replies(count=RUN["replies"], seed=RUN["seed"]):
    """Seeded replies of a teacher: one to four sentences of three to
    twelve words each, and one sentence in ten ends with a question mark."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        sentences = []
        for _ in range(rng.randint(1, 4)):
            words = [rng.choice(WORDS) for _ in range(rng.randint(3, 12))]
            words[-1] += "?" if rng.random() < 0.1 else "."
            sentences.append(" ".join(words))
        out.append(" ".join(sentences))
    return out


def student(targets):
    """A small student that only counts which token follows which."""
    follows = {}
    for tokens in targets:
        before = START
        for token in tokens:
            follows.setdefault(before, Counter())[token] += 1
            before = token
    return follows


def write(follows, rng, cap, end):
    """One reply of the student: each token is drawn by how often it
    followed the one before, until the end marker comes or `cap` tokens
    are written. A token that nothing ever followed ends the reply
    without a marker."""
    tokens = []
    before = START
    while len(tokens) < cap:
        if before not in follows:
            break
        options = follows[before]
        token = rng.choices(list(options), list(options.values()))[0]
        tokens.append(token)
        if token == end:
            break
        before = token
    return tokens
