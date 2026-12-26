"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the reply of a call found another way (by walking the events of
the call in the order of the clock), the nearest-rank percentile found by
counting, and seeded simulated calls in which one attempt in fifty is
slow."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "hedged_requests"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
SIMULATION = {"seed": 5601, "calls": 100_000, "slow_one_in": 50}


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


def events_of(first, second, delay):
    """What happens in one call, in the order of the clock: the first
    attempt is sent, a second one is sent when the delay passes without an
    answer, and each attempt that was sent answers after its seconds. Each
    event is (moment, what). An answer at the very moment of the delay comes
    before the second attempt would be sent, so none is sent."""
    events = [(0.0, "first sent"), (first, "first answers")]
    if first > delay:
        events += [(delay, "second sent"), (delay + second, "second answers")]
    return sorted(events)


def reply_another_way(first, second, delay):
    """The moment of the first answer among the events of the call."""
    for moment, what in events_of(first, second, delay):
        if what.endswith("answers"):
            return moment
    raise AssertionError("a call always has an answer")


def work_another_way(first, second, delay):
    """The replica seconds of one call when every attempt is stopped at the
    reply: for each attempt that was sent, the time from its sending to
    the reply."""
    events = events_of(first, second, delay)
    reply = reply_another_way(first, second, delay)
    return sum(reply - moment for moment, what in events if what.endswith("sent"))


def shipped_another_way(first, second, timeout):
    """What shipped, by the clock: the first attempt answers unless the
    timeout comes before it; then a second attempt starts at the timeout."""
    events = sorted([(first, 0, "first answers"), (timeout, 1, "timeout")])
    if events[0][2] == "first answers":
        return first
    return timeout + second


def percentile_another_way(values, p):
    """The nearest-rank percentile by counting: the smallest of the values
    that has at least p percent of them at or below it."""
    for candidate in sorted(values):
        at_or_below = sum(1 for value in values if value <= candidate)
        if at_or_below * 100 >= p * len(values):
            return candidate
    raise AssertionError("the largest value has all of them at or below it")


def attempt(rng, slow_one_in):
    """The seconds of one attempt: a fifth of a second and an exponential
    part of 0.12 on average, and for one attempt in `slow_one_in` between
    1.5 and 8 seconds more."""
    seconds = 0.2 + rng.expovariate(1 / 0.12)
    if rng.randrange(slow_one_in) == 0:
        seconds += rng.uniform(1.5, 8.0)
    return round(seconds, 3)


def simulated_calls(seed=SIMULATION["seed"], calls=SIMULATION["calls"], slow_one_in=SIMULATION["slow_one_in"]):
    """Calls as (first, second): the seconds of a first attempt and of a
    second one on another replica. The two are drawn apart from each
    other: a slow replica says nothing about the next one."""
    rng = random.Random(seed)
    return [(attempt(rng, slow_one_in), attempt(rng, slow_one_in)) for _ in range(calls)]


def simulated_heavy_requests(seed=SIMULATION["seed"], calls=SIMULATION["calls"], slow_one_in=SIMULATION["slow_one_in"]):
    """Calls in which the slowness belongs to the request, not to the
    replica: one request in `slow_one_in` is heavy, and takes between 1.5
    and 8 seconds more on every replica that it is sent to."""
    rng = random.Random(seed)
    out = []
    for _ in range(calls):
        first = 0.2 + rng.expovariate(1 / 0.12)
        second = 0.2 + rng.expovariate(1 / 0.12)
        if rng.randrange(slow_one_in) == 0:
            more = rng.uniform(1.5, 8.0)
            first += more
            second += more
        out.append((round(first, 3), round(second, 3)))
    return out
