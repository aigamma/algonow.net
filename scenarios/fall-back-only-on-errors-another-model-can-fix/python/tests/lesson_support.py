"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a walk down the chain worked out from what each model does with a
request (no errors are raised or caught in it), seeded random requests, and a
simulated run in which one request in twenty is wrong."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "model_fallback"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 4401, "requests": 20000}
ERRORS = {"times out": "TimeoutError", "is busy": "ConnectionError"}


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


def walked(request, models, passes_on):
    """What a chain does with a request, read off what each model does with
    it: the outcome, the model that answered, the models that were called,
    and what failed before the end. With `passes_on`, a refusal ends the
    walk; without it, the walk goes on as it did when it shipped."""
    called = []
    failed = []
    for model in models:
        called.append(model)
        does = request["does"].get(model, "answers")
        if does == "answers":
            return {"outcome": "answered", "model": model, "called": called, "failed": failed}
        if does == "refuses" and passes_on:
            return {"outcome": "passed on", "model": None, "called": called, "failed": failed}
        if does in ERRORS:
            failed.append(f"{model}: {ERRORS[does]}")
    return {"outcome": "no model answered", "model": None, "called": called, "failed": failed}


def random_request(rng, models, number=0):
    """A request for which each model answers, times out, is busy, or
    refuses, as chance has it."""
    return {"id": f"x{number}", "what": "", "does": {model: rng.choice(["answers", "answers", "times out", "is busy", "refuses"]) for model in models}}


def simulated_requests(seed=RUN["seed"], count=RUN["requests"]):
    """Requests of a run in which one in twenty is wrong, so that the two
    strict models refuse it and the small one answers, and in which every
    model is now and then slow or busy for the others."""
    rng = random.Random(seed)
    requests = []
    for number in range(count):
        does = {}
        if rng.random() < 0.05:
            does = {"large": "refuses", "medium": "refuses"}
        else:
            for model, slow, busy in (("large", 0.04, 0.03), ("medium", 0.02, 0.01), ("small", 0.01, 0.0)):
                roll = rng.random()
                if roll < slow:
                    does[model] = "times out"
                elif roll < slow + busy:
                    does[model] = "is busy"
        requests.append({"id": f"q{number}", "what": "", "does": does})
    return requests
