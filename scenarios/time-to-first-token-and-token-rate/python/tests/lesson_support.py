"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the measures of a stream found another way (from the stream spread
out token by token), and seeded traffic with known problems."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "stream_timing"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7401, "requests": 20000, "short": 0.70, "medium": 0.25, "slow_start": 0.04, "slow_flow": 0.03, "stall": 0.02, "no_token": 0.01}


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


def token_times(chunks):
    """A stream spread out token by token: for every token the time at
    which it arrived and the number of the chunk that brought it."""
    return [(arrived, number) for number, (arrived, count) in enumerate(chunks) for _ in range(count)]


def measure_another_way(sent, chunks):
    """The four measures from the stream token by token: the wait for
    the first token, the tokens that the later chunks bring for each
    second between the first token and the last, the wait for the last
    token, and the number of tokens."""
    tokens = token_times(chunks)
    if not tokens:
        return None, None, None, 0
    first = min(arrived for arrived, number in tokens)
    last = max(arrived for arrived, number in tokens)
    later = sum(1 for arrived, number in tokens if number > 0)
    rate = later / ((last - first) / 1000) if last > first else None
    return first - sent, rate, last - sent, len(tokens)


def longest_gap_another_way(chunks):
    """The longest time between two arrivals that follow each other, from the sorted times of arrival."""
    times = sorted(arrived for arrived, count in chunks)
    return max([later - earlier for earlier, later in zip(times, times[1:])], default=0)


def traffic(seed=RUN["seed"], count=RUN["requests"]):
    """Seeded traffic. An answer is short (20 to 120 tokens), medium (120
    to 400), or long (400 to 900). It starts after 0.3 to 0.9 seconds and
    flows at 40 to 60 tokens a second, in chunks of 5 to 20 tokens. Four
    things can go wrong, each on its own: a start that is 5 to 8 seconds
    late, a flow of 8 to 18 tokens a second, a pause of 4 to 7 seconds in
    the middle, and no token at all. Returns a list of (id, sent, chunks,
    problems), where problems is a list of the things that went wrong."""
    rng = random.Random(seed)
    out = []
    sent = 0
    for number in range(count):
        sent += rng.randint(50, 400)
        kind = rng.random()
        if kind < RUN["short"]:
            tokens = rng.randint(20, 120)
        elif kind < RUN["short"] + RUN["medium"]:
            tokens = rng.randint(120, 400)
        else:
            tokens = rng.randint(400, 900)
        problems = []
        if rng.random() < RUN["no_token"]:
            out.append((f"q{number:05d}", sent, [], ["no token"]))
            continue
        start = rng.randint(300, 900)
        if rng.random() < RUN["slow_start"]:
            start += rng.randint(5000, 8000)
            problems.append("slow start")
        rate = rng.uniform(40, 60)
        if rng.random() < RUN["slow_flow"]:
            rate = rng.uniform(8, 18)
            problems.append("slow flow")
        pause = 0
        if rng.random() < RUN["stall"]:
            pause = rng.randint(4000, 7000)
            problems.append("stalled")
        sizes = []
        left = tokens
        while left > 0:
            size = min(left, rng.randint(5, 20))
            sizes.append(size)
            left -= size
        chunks = []
        clock = sent + start
        for place, size in enumerate(sizes):
            if place > 0:
                clock += max(1, round(1000 * size / rate))
                if pause and place == len(sizes) // 2:
                    clock += pause
            chunks.append((clock, size))
        if pause and len(sizes) < 2:
            problems.remove("stalled")
        out.append((f"q{number:05d}", sent, chunks, problems))
    return out
