"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a test of completeness written another way (a scan of brackets
and quotes, where the lesson parses), seeded random JSON answers, and a
simulated teacher run in which long tickets need long answers."""
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "finished_outputs"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 4101, "tickets": 2000}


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


def closed(text):
    """Whether a text that begins a JSON object also ends it, found by a scan
    and not by parsing: every bracket that was opened outside a string has
    been closed, the last character closes the first, and the scan does not
    end inside a string."""
    stack = []
    in_string = escaped = False
    stripped = text.strip()
    if not stripped.startswith("{"):
        return False
    for position, char in enumerate(stripped):
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
        elif char == '"':
            in_string = True
        elif char in "{[":
            stack.append(char)
        elif char in "}]":
            if not stack:
                return False
            stack.pop()
            if not stack and position != len(stripped) - 1:
                return False
    return not stack and not in_string


def random_answer(rng):
    """A JSON object as a teacher might write it: a category, a summary with
    quotes, braces, and a backslash in it now and then, and sometimes a list
    or an object inside."""
    words = ["refund", "invoice", "outage", "reset", "the EU", "a \"quoted\" word", "a {brace}", "a back\\slash", "9:00", "naïve"]
    answer = {"category": rng.choice(["billing", "outage", "access"]), "summary": " ".join(rng.choice(words) for _ in range(rng.randint(1, 8)))}
    if rng.random() < 0.5:
        answer["next"] = [rng.choice(words) for _ in range(rng.randint(0, 3))]
    if rng.random() < 0.3:
        answer["meta"] = {"urgent": rng.random() < 0.5, "count": rng.randint(0, 99), "note": None}
    return json.dumps(answer, ensure_ascii=rng.random() < 0.5)


def simulated_run(limit, seed=RUN["seed"], count=RUN["tickets"]):
    """A teacher run on tickets of many lengths. The words of a ticket come
    from a long-tailed distribution, and its answer needs 12 tokens, one more
    for every 12 words of the ticket, and up to 6 beyond that. An answer that
    needs more than the limit is cut off: its reason is length, it has as
    many tokens as the limit, and its text is not complete."""
    rng = random.Random(seed)
    outputs = []
    for number in range(count):
        words = int(rng.lognormvariate(4.0, 0.6)) + 5
        needs = 12 + words // 12 + rng.randint(0, 6)
        done = needs <= limit
        outputs.append({"id": f"s{number}", "finish": "stop" if done else "length", "tokens": min(needs, limit), "words": words,
                        "needs": needs, "text": '{"category": "billing"}' if done else '{"category": "bill'})
    return outputs
