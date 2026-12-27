"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded backend with a queue, in front of which a gateway gives up on
a call after a second and may try again. The lesson files do not import
this module, and they run without it."""
import collections
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "retry_budget"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: five minutes in ticks of a tenth of a second. About 80
# requests a second come in. The backend serves 100 calls a second from one
# queue, first come, first served, and 30 a second from second 60 to second
# 90. A call that is served fails by chance 1 time in 100. The gateway gives
# up on a call that has waited a second; the call itself stays in the queue
# and is served later for nothing. A request is tried three times at the
# most. All of this is made up: it shows what retries do to one backend
# that was slow for half a minute, and not how any real backend behaves.
RUN = {"seed": 14001, "seconds": 300, "rate": 80, "capacity": 100, "slow": (60, 90), "slow_capacity": 30, "timeout": 10, "attempts": 3, "chance": 0.01}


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


def storm(retry, settle=None, start=0, seed=RUN["seed"], attempts=RUN["attempts"], seconds=RUN["seconds"], slow=RUN["slow"]):
    """One seeded run. `retry` says whether a failed call may be tried again, given the budget; `settle` gives the
    budget after a call, and is None for a gateway that keeps no budget. For every second: the calls that were
    sent, the requests that were answered, the requests that failed for good, and the calls in the queue at its end."""
    rng, luck = random.Random(seed), random.Random(seed + 7)     # the requests that come in, and the calls that fail by chance
    tokens = start
    queue = collections.deque()      # calls that wait at the backend: (tick sent, request, try)
    waiting = {}                     # request -> (try, tick sent), while its client still waits for that call
    sent, answered, failed, depth = [0] * seconds, [0] * seconds, [0] * seconds, [0] * seconds
    made, credit = 0, 0.0

    def over(request, attempt, tick, second):
        """A call has failed at the client: it is tried again, or the request fails for good."""
        nonlocal tokens
        if settle is not None:
            tokens = settle(tokens, False)
        if attempt < attempts and retry(tokens):
            waiting[request] = (attempt + 1, tick)
            queue.append((tick, request, attempt + 1))
            sent[second] += 1
        else:
            failed[second] += 1

    for tick in range(seconds * 10):
        second = tick // 10
        for request in [name for name, (attempt, when) in waiting.items() if tick - when >= RUN["timeout"]]:
            attempt, when = waiting.pop(request)
            over(request, attempt, tick, second)
        arrive = RUN["rate"] / 10 * (0.5 + rng.random())
        for _ in range(int(arrive) + (1 if rng.random() < arrive - int(arrive) else 0)):
            waiting[made] = (1, tick)
            queue.append((tick, made, 1))
            sent[second] += 1
            made += 1
        credit += (RUN["slow_capacity"] if slow[0] <= second < slow[1] else RUN["capacity"]) / 10
        while queue and credit >= 1:
            credit -= 1
            when, request, attempt = queue.popleft()
            if waiting.get(request) != (attempt, when):
                continue                      # nobody waits for this call any more: it was served for nothing
            del waiting[request]
            if luck.random() < RUN["chance"]:
                over(request, attempt, tick, second)
            else:
                answered[second] += 1
                if settle is not None:
                    tokens = settle(tokens, True)
        if not queue:
            credit = min(credit, 1.0)
        depth[second] = len(queue)
    return sent, answered, failed, depth


def recovered(run):
    """The first second after the slow half minute from which, for five seconds, the queue is under a second of
    work and 95 of 100 calls are answered; None when that never comes."""
    sent, answered, failed, depth = run
    for second in range(RUN["slow"][1], len(depth) - 5):
        if all(depth[later] < RUN["capacity"] and answered[later] >= 0.95 * sent[later] for later in range(second, second + 5)):
            return second
    return None
