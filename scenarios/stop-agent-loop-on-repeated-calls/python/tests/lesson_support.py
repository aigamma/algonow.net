"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a scripted model that plays back a list of actions, an
independent statement of where a guarded loop must stop (the first answer,
the first call that equals an earlier one, or the cap, read straight off the
list of actions with plain comparisons and no set), the same with one
warning, tools that count how often they run, and seeded random scripts."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "agent_loop_guard"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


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


def scripted(actions):
    """A model that plays back a list of actions, one for every entry there
    is in the history, whatever the results were."""
    def model(question, history):
        return actions[len(history)]
    return model


def expected_stop(actions, max_steps):
    """Where the guarded loop must stop when the model plays `actions`: at the
    first answer, at the first call that equals a call before it, or at the
    cap. Returns the reason and the number of model calls."""
    for step, action in enumerate(actions[:max_steps]):
        if action[0] == "answer":
            return "answered", step + 1
        if any(action[1:] == earlier[1:] for earlier in actions[:step]):
            return "repeated call", step + 1
    return "out of steps", max_steps


def expected_stop_with_warning(actions, max_steps):
    """The same for a loop that lets the first repeat pass with a warning."""
    repeats = 0
    for step, action in enumerate(actions[:max_steps]):
        if action[0] == "answer":
            return "answered", step + 1
        if any(action[1:] == earlier[1:] for earlier in actions[:step]):
            repeats += 1
            if repeats == 2:
                return "repeated call", step + 1
    return "out of steps", max_steps


def counting_tools(names):
    """Tools that return a short text and write down every call they get."""
    log = []

    def tool(name):
        def run(**args):
            log.append((name, dict(args)))
            return f"{name} says {sorted(args.items())}"
        return run

    return {name: tool(name) for name in names}, log


def counting(model):
    """The same model, and a list of how many results it could read at each call."""
    reads = []

    def wrapped(question, history):
        reads.append(len(history))
        return model(question, history)

    return wrapped, reads


NAMES = ["search", "lookup", "status"]
VALUES = ["a", "b", "c"]


def random_script(rng, length=14):
    """A list of actions long enough for any cap up to twelve: calls to three
    tools with one or two arguments, written in either order, and now and
    then an answer. Few tools and few values, so calls do repeat."""
    actions = []
    for _ in range(length):
        if rng.random() < 0.08:
            actions.append(("answer", f"done after {len(actions)} calls"))
            continue
        pairs = [("id", rng.choice(VALUES))]
        if rng.random() < 0.5:
            pairs.append(("page", rng.choice([1, 2])))
        rng.shuffle(pairs)
        actions.append(("call", rng.choice(NAMES), dict(pairs)))
    return actions
