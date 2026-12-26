"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an output file read another way, the label the stand-in teacher
gives worked out another way, and a simulated labeling job that is killed
again and again until it is done."""
import io
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "labeling_resume"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
JOB = {"seed": 5301, "jobs": 100, "prompts": 1000, "calls_between_kills": 400}
TEXTS = ["I was charged twice", "My card was declined again", "The reset link is dead", "I cannot sign in", "Where is my refund",
         "Export all invoices", "Please cancel my plan", "How do I add a seat", "The app is slow today"]


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        result = subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                                capture_output=True, text=True, timeout=60)
        left = sorted(entry.name for entry in Path(empty).iterdir())
    return result, left


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it
    there. Returns the result, and what the run left in the directory."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))[0]


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def label_another_way(text):
    """The label the stand-in teacher gives a text, worked out another way:
    the place of every word of the rules in the text, and the earliest rule
    among those that are there."""
    rules = ["charged billing", "declined billing", "reset login", "sign in login", "refund refund", "export export", "cancel plan"]
    lowered = text.lower()
    found = [(number, rule.rsplit(" ", 1)[1]) for number, rule in enumerate(rules) if rule.rsplit(" ", 1)[0] in lowered]
    return min(found)[1] if found else "other"


EVERY_TEACHER = object()


def read_another_way(text, teacher=EVERY_TEACHER):
    """An output file read another way: every line that a file object hands
    out is parsed on its own. Returns the labels, the lines that are no
    record, and whether the text ends with a whole line. With `teacher`,
    only the records that name it count; None is a record that names none."""
    labels, broken = {}, 0
    for line in io.StringIO(text, newline="\n"):
        if not line.strip():
            continue
        try:
            record = json.loads(line)
            good = isinstance(record, dict) and "id" in record and "label" in record
        except ValueError:
            good = False
        if not good:
            broken += 1
        elif teacher is EVERY_TEACHER or record.get("teacher") == teacher:
            labels[record["id"]] = record["label"]
    return labels, broken, text == "" or text[-1] == "\n"


def write_text(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)


def read_text(path):
    with open(path, encoding="utf-8", newline="\n") as handle:
        return handle.read()


def random_prompts(rng, count):
    return [{"id": f"s{number:04d}", "text": rng.choice(TEXTS)} for number in range(count)]


def job(label, prompts, rng, calls_between_kills, cut_lines):
    """Run `label` on `prompts` again and again until a run gets to its end.
    Every call may be the one during which the run is killed, one time in
    `calls_between_kills`. With `cut_lines`, half of the killed runs also
    leave half a record at the end of the file. Returns the number of runs,
    the calls of all of them, and the text of the file at the end."""
    runs = calls = 0
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "labels.jsonl")
        while True:
            kill_at = 1
            while rng.random() >= 1 / calls_between_kills:
                kill_at += 1
            state = {"calls": 0, "kill_at": kill_at}
            runs += 1
            try:
                label(prompts, path, state)
                calls += state["calls"]
                return runs, calls, read_text(path)
            except ConnectionError:
                calls += state["calls"]
                if cut_lines and os.path.exists(path) and rng.random() < 0.5:
                    with open(path, "a", encoding="utf-8", newline="\n") as handle:
                        handle.write('{"id": "s' + str(rng.randint(0, 9999)).zfill(4) + '", "la')
