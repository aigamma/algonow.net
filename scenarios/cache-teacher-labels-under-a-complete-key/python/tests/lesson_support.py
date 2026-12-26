"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the labels of a run with no cache at all, a stand-in teacher for
the measurement whose labels depend on the model and on the instruction for
a share of the prompts, and a year of twelve labeling runs in which the
teacher and the instruction change."""
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "label_cache"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
YEAR = {"prompts": 2_000, "runs": [("v1", "i1"), ("v1", "i1"), ("v1", "i2"), ("v1", "i2"), ("v2", "i2"), ("v2", "i2"),
                                   ("v1", "i2"), ("v2", "i2"), ("v2", "i3"), ("v2", "i3"), ("v3", "i3"), ("v3", "i3")]}
CLASSES = ["billing", "refund", "outage", "account", "other"]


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


def without_a_cache(ask, prompts, model, instruction):
    """The labels of a run in which the teacher `ask` is asked for every
    prompt, every time: what a cache has to give back, whatever it holds."""
    return [ask(model, instruction, prompt, []) for prompt in prompts]


def number_from(*parts):
    """A number between 0 and 99 that depends on the parts and on nothing else."""
    return int(hashlib.sha256("\x1f".join(parts).encode("utf-8")).hexdigest(), 16) % 100


def measured_teacher(model, instruction, prompt, calls):
    """The teacher of the measurement. A prompt has a label of its own. For
    15 prompts in a hundred the model gives another one, and for 10 in a
    hundred the instruction does: a new teacher or a new instruction
    changes some answers, and not all of them."""
    calls.append((model, prompt))
    label = number_from("prompt", prompt) % len(CLASSES)
    if number_from("model", model, prompt) < 15:
        label += 1 + number_from("how", model, prompt) % (len(CLASSES) - 1)
    if number_from("instruction", instruction, prompt) < 10:
        label += 1 + number_from("how", instruction, prompt) % (len(CLASSES) - 1)
    return CLASSES[label % len(CLASSES)]


def year_of_prompts(count=YEAR["prompts"]):
    return [f"ticket {number:04d}" for number in range(count)]
