"""Shared by the lesson's two test modules: run one file alone in an empty
directory, one queue written another way (driven by a clock), balancers that
bind a request to a replica when it arrives, a seeded load, and the seconds
in which a request waits while a replica stands idle."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "one_queue"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
LOAD = {"seed": 8001, "requests": 20000, "replicas": 4, "longest_gap": 4, "long_share": 0.1, "short": (1, 4), "long": (20, 60)}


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


def queue_by_the_clock(requests, ready_at):
    """One queue another way. A clock ticks through the seconds. At each
    second the requests that have arrived join one line, and while the line
    is not empty and a replica is free, the first request in line goes to
    the replica that has been free longest (of several, the lowest number).
    Nothing here looks ahead. Returns a (replica, wait) for each request."""
    free_from = list(ready_at)
    line = []
    served = [None] * len(requests)
    clock = 0
    arrived = 0
    done = 0
    while done < len(requests):
        while arrived < len(requests) and requests[arrived][0] <= clock:
            line.append(arrived)
            arrived += 1
        while line:
            free = [replica for replica in range(len(free_from)) if free_from[replica] <= clock]
            if not free:
                break
            replica = min(free, key=lambda one: (free_from[one], one))
            number = line.pop(0)
            arrives, needs = requests[number]
            served[number] = (replica, clock - arrives)
            free_from[replica] = clock + needs
            done += 1
        clock += 1
    return served


def bound_on_arrival(requests, replicas, choose):
    """A balancer that binds a request to a replica the moment it arrives,
    and sees only how many requests each replica holds, working or
    waiting. `choose(turn, counts)` names the replica."""
    free_at = [0] * replicas
    finishes = [[] for _ in range(replicas)]
    served = []
    for turn, (arrives, needs) in enumerate(requests):
        counts = []
        for replica in range(replicas):
            finishes[replica] = [finish for finish in finishes[replica] if finish > arrives]
            counts.append(len(finishes[replica]))
        replica = choose(turn, counts)
        start = max(arrives, free_at[replica])
        free_at[replica] = start + needs
        finishes[replica].append(start + needs)
        served.append((replica, start - arrives))
    return served


def fewest_in_flight(seed):
    """The replica that holds the fewest requests; of several, one at random."""
    rng = random.Random(seed)

    def choose(turn, counts):
        low = min(counts)
        return rng.choice([replica for replica, count in enumerate(counts) if count == low])
    return choose


def two_choices(seed):
    """Two replicas at random, and of those the one that holds fewer."""
    rng = random.Random(seed)

    def choose(turn, counts):
        one, other = rng.sample(range(len(counts)), 2)
        return one if counts[one] <= counts[other] else other
    return choose


def at_random(seed):
    rng = random.Random(seed)
    return lambda turn, counts: rng.randrange(len(counts))


def load(count=LOAD["requests"], seed=LOAD["seed"]):
    """`count` requests in whole seconds: gaps of 0 to 4 seconds between
    arrivals, nine requests in ten short (1 to 4 seconds of work), one in
    ten a long generation (20 to 60 seconds)."""
    rng = random.Random(seed)
    out = []
    clock = 0
    for _ in range(count):
        clock += rng.randint(0, LOAD["longest_gap"])
        low, high = LOAD["long"] if rng.random() < LOAD["long_share"] else LOAD["short"]
        out.append((clock, rng.randint(low, high)))
    return out


def idle_while_waiting(requests, served, replicas):
    """The number of seconds in which at least one request waits while at
    least one replica stands idle."""
    end = max(arrives + wait + needs for (arrives, needs), (replica, wait) in zip(requests, served))
    waiting = [0] * (end + 1)
    working = [0] * (end + 1)
    for (arrives, needs), (replica, wait) in zip(requests, served):
        for second in range(arrives, arrives + wait):
            waiting[second] += 1
        for second in range(arrives + wait, arrives + wait + needs):
            working[second] += 1
    return sum(1 for second in range(end) if waiting[second] > 0 and working[second] < replicas)


def nearest_rank(values, percent):
    """The value at a percentile by nearest rank."""
    ordered = sorted(values)
    rank = max(1, -(-percent * len(ordered) // 100))
    return ordered[rank - 1]
