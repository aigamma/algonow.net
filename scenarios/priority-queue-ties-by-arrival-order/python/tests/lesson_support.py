"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the order of service made another way (a line of its own for
every kind, and no heap), seeded random requests, and a simulated gateway
with one worker, in which requests arrive in bursts and one is served in
every tick."""
import collections
import heapq
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "request_queue"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 5001, "ticks": 40000}
ORDER = ["chat", "embed", "batch"]
MIX = ["chat", "chat", "chat", "embed", "batch", "batch"]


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


def run_with_hash_seed(arguments, seed):
    """Run Python with a chosen seed for the hashes of text, so that the
    order in which a set of names is walked is a known one. (python -I
    would ignore the variable that sets the seed, so -I is left out here.)"""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
    env["PYTHONHASHSEED"] = str(seed)
    return subprocess.run([sys.executable, "-S", *arguments], cwd=PACKAGE, env=env, capture_output=True, text=True, timeout=60)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def lined_up(requests, inside=None):
    """The order of service made another way: every kind has a line of its
    own, in order of arrival, and the lines are emptied one after another,
    chat first. `inside` may put the ids of one line into another order."""
    lines = {kind: [] for kind in ORDER}
    for request in requests:
        lines[request["kind"]].append(request["id"])
    order = []
    for kind in ORDER:
        order += inside(lines[kind]) if inside else lines[kind]
    return order


def paid_first(paid):
    """An order for one line: the paid requests as they came, and then the others as they came."""
    return lambda names: [name for name in names if name in paid] + [name for name in names if name not in paid]


def random_requests(rng, most=40):
    """Up to `most` requests with ids that are in no order, of the three kinds."""
    count = rng.randint(0, most)
    names = rng.sample([f"{letter}{digit}{other}" for letter in "abcdefghkmnpqrstuvwx" for digit in "0123456789" for other in "acfnqrwx"], count)
    return [{"id": name, "kind": rng.choice(MIX)} for name in names]


def simulated_arrivals(seed=RUN["seed"], ticks=RUN["ticks"]):
    """For every tick the requests that arrive in it: none, one, or a burst
    of two or three. Every request has an id that says nothing about when
    it came, a kind, its tick, and its number in order of arrival."""
    rng = random.Random(seed)
    arrivals = []
    number = 0
    for tick in range(ticks):
        burst = []
        for _ in range(rng.choice([0, 0, 0, 0, 1, 1, 1, 2, 3])):
            burst.append({"id": f"{rng.getrandbits(48):012x}", "kind": rng.choice(MIX), "at": tick, "number": number})
            number += 1
        arrivals.append(burst)
    return arrivals


def waits(arrivals, make_key):
    """Serve one request in every tick from a heap whose keys the lesson's
    function makes, and return for every request that was served its kind,
    the ticks it waited, and its id, and how many requests were left."""
    waiting = {}
    heap = []
    served = []
    for tick, burst in enumerate(arrivals):
        for request in burst:
            waiting[request["id"]] = request
            heapq.heappush(heap, make_key(request, request["number"]))
        if heap:
            request = waiting.pop(heapq.heappop(heap)[-1])
            served.append((request["kind"], tick - request["at"], request["id"]))
    return served, len(heap)


def waits_in_lines(arrivals):
    """The same gateway with a line for every kind and no heap: in every
    tick the first request of the first line that is not empty is served."""
    lines = {kind: collections.deque() for kind in ORDER}
    served = []
    for tick, burst in enumerate(arrivals):
        for request in burst:
            lines[request["kind"]].append(request)
        for kind in ORDER:
            if lines[kind]:
                request = lines[kind].popleft()
                served.append((request["kind"], tick - request["at"], request["id"]))
                break
    return served, sum(len(line) for line in lines.values())


def at_share(values, share):
    """The value below which that share of the values lies."""
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(share * len(ordered)))]
