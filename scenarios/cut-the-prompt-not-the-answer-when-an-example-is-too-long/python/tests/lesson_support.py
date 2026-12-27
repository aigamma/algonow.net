"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an example fitted another way (built from the end, token by token),
and seeded examples with the lengths of support conversations."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "cut_prompt"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 10501, "examples": 5000, "limit": 512}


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


def fit_another_way(prompt, answer, limit, least=0):
    """An example fitted another way: the answer is laid down first, and
    tokens of the prompt are put in front of it one by one, from the newest
    back, while there is room. None when no token of the prompt goes in, or
    when the prompt is cut to fewer than `least` tokens."""
    if len(answer) >= limit:
        return None
    tokens = list(answer)
    taken = 0
    for token in reversed(prompt):
        if len(tokens) == limit:
            break
        tokens.insert(0, token)
        taken += 1
    if taken < least and taken < len(prompt):
        return None
    return tokens


def examples(seed=RUN["seed"], count=RUN["examples"]):
    """Seeded examples as (prompt, answer), each a list of numbered tokens.
    The lengths are spread like those of support conversations: most prompts
    have a few hundred tokens and some have thousands, and most answers have
    under a hundred tokens and a few have several hundred. A token is a pair
    of the letter of its side and its place, so that a test can tell where
    each one came from."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        prompt = max(8, int(rng.lognormvariate(5.5, 0.9)))
        answer = max(4, int(rng.lognormvariate(4.3, 0.6)))
        out.append(([("p", place) for place in range(prompt)], [("a", place) for place in range(answer)]))
    return out
