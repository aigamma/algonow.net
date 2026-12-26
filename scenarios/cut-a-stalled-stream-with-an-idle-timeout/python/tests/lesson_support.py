"""Shared by the lesson's two test modules: run one file alone in an empty
directory, a client played tick by tick as a check made another way, and
seeded streams: healthy ones with a pause now and then, streams that stall,
and streams that never start."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "idle_timeout"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 10401, "streams": 5000, "stall": 0.03, "never": 0.01, "think": 0.1, "pause": 1 / 300, "long_pause": 0.02}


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


def played(times, done, total, idle=None, first=None):
    """A client played tick by tick, in tenths of a second: at every tick it
    takes the chunks that have arrived, and it stops when the end marker has
    come with the last chunk, when it has been silent for longer than the
    limit that holds (the limit for the first chunk before any chunk, the idle
    limit after), or when the total limit is over. Times are whole tenths."""
    tenths = [round(time * 10) for time in times]
    limit_total = round(total * 10)
    taken, last = 0, 0
    for now in range(0, limit_total + 1):
        while taken < len(tenths) and tenths[taken] == now:
            taken += 1
            last = now
        if done and taken == len(tenths) and (not tenths or tenths[-1] <= now):
            return "finished", last / 10
        limit = None if idle is None else round((first if first is not None and taken == 0 else idle) * 10)
        if limit is not None and now - last >= limit and last + limit < limit_total + (1 if last + limit == limit_total else 0):
            return "stalled", (last + limit) / 10
    return "timed out", total


def stream(rng):
    """One seeded stream: (its kind, the seconds at which its chunks arrive,
    whether its end marker comes). The first chunk of a stream comes after
    0.3 to 3 seconds, and in 1 stream in 10 after a think of 5 to 25 seconds.
    Then 5 to 300 chunks follow, 0.1 to 0.6 seconds apart, with a pause of 1
    to 4 seconds in 1 gap in 300; and 1 stream in 50 has one long pause of 6
    to 18 seconds somewhere, as a call of a tool makes. 3 streams in 100
    stall: their chunks stop at some place and nothing more comes. 1 stream in
    100 never starts."""
    roll = rng.random()
    if roll < RUN["never"]:
        return "never started", [], False
    time = rng.uniform(5, 25) if rng.random() < RUN["think"] else rng.uniform(0.3, 3)
    times = [round(time, 1)]
    count = rng.randint(5, 300)
    long_at = rng.randrange(count) if rng.random() < RUN["long_pause"] else -1
    for number in range(count):
        if number == long_at:
            time += rng.uniform(6, 18)
        else:
            time += rng.uniform(1, 4) if rng.random() < RUN["pause"] else rng.uniform(0.1, 0.6)
        times.append(round(time, 1))
    if roll < RUN["never"] + RUN["stall"]:
        return "stalled", times[:rng.randint(1, len(times) - 1)], False
    return "healthy", times, True


def streams(seed=RUN["seed"], count=RUN["streams"]):
    rng = random.Random(seed)
    return [stream(rng) for _ in range(count)]
