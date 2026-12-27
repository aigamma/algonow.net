"""Shared by the lesson's tests: where the files are, how to run one alone,
the count of failed requests made another way, and seeded rolling restarts."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "ready_not_alive"
FIXTURES = HERE.parent / "fixtures"

RUN = {"seed": 11001, "rollouts": 1000, "pause": 5}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def state(times, second):
    """The state of a replica in a second, in one word."""
    begins, up, loaded = times
    if begins <= second < up:
        return "down"
    if up <= second < loaded:
        return "loading"
    return "ready"


def failed_another_way(rollout, first, last, sent_to):
    """The failed requests of the seconds `first` to `last` from the states
    of the replicas: `sent_to` names the states that are sent requests. A
    request fails when nobody is sent it, or when the replica whose turn it
    is does not have the state "ready"."""
    count = 0
    for second in range(first, last + 1):
        states = [(name, state(times, second)) for name, times in rollout.items()]
        chosen = [(name, word) for name, word in states if word in sent_to]
        if not chosen or chosen[second % len(chosen)][1] != "ready":
            count += 1
    return count


def waited(delay):
    """A rival check: a replica is sent requests once its new process has
    been up for `delay` seconds, whether its model is loaded or not."""
    def check(times, second):
        begins, up, loaded = times
        return second < begins or second >= up + delay
    return check


def plans(pace, count=RUN["rollouts"], seed=RUN["seed"], pause=RUN["pause"]):
    """Seeded rolling restarts as dictionaries of (begins, up, loaded). A
    rollout has 3 to 8 replicas. A replica is between two processes for 3 to
    8 seconds, and then loads its model for 30 seconds and more, with a long
    tail up to 240. The next restart begins `pause` seconds after the one
    before is up (pace "alive") or has its model loaded (pace "ready"). Only
    random() is drawn from, whose sequence for a seed Python guarantees."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        rollout = {}
        begins = 0
        for number in range(3 + int(rng.random() * 6)):
            up = begins + 3 + int(rng.random() * 6)
            loaded = up + min(240, 30 + int(-40 * math.log(1 - rng.random())))
            rollout[f"r{number + 1}"] = (begins, up, loaded)
            begins = (up if pace == "alive" else loaded) + pause
        out.append(rollout)
    return out


def length(rollout):
    """The seconds of a rollout: until 10 seconds after its last replica is ready."""
    return max(loaded for begins, up, loaded in rollout.values()) + 10
