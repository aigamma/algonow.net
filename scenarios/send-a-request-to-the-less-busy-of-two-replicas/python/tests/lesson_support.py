"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded run of replicas behind balancers that share an old report of
the loads. The lesson files do not import this module, and they run
without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "two_choices"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 8 replicas that each work on 4 requests at a time, for 6,000 ticks. A request needs 1 to 8 ticks
# of work for 9 requests in 10, and 20 to 60 ticks for the tenth; they come in at 8 tenths of what the replicas can
# do. The report says how many requests each replica holds, running or waiting, and is written again every 10
# ticks. The requests come to 4 balancers in turn. A balancer sees the report, and where it is said so also what it
# has sent itself since the report was written. The wait of a request is the ticks from its coming in to the start
# of its work. All of it is made up: the numbers show how the ways of picking a replica differ on a load like this
# one, and not what any real fleet does.
RUN = {"seed": 14601, "replicas": 8, "slots": 4, "ticks": 6000, "load": 0.8, "every": 10, "balancers": 4}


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


def work(rng):
    """The ticks of work that a request needs: 1 to 8 for 9 requests in 10, and 20 to 60 for the tenth."""
    if rng.random() < 0.9:
        return 1 + int(rng.random() * 8)
    return 20 + int(rng.random() * 41)


MEAN_WORK = 0.9 * 4.5 + 0.1 * 40


@functools.lru_cache(maxsize=None)
def waits(policy, own=False, every=RUN["every"], balancers=RUN["balancers"], seed=RUN["seed"], replicas=RUN["replicas"]):
    """One seeded run with one way of picking a replica: "least" (the least busy of all, the lesson's least_of_all),
    "two" (the lesson's two_at_random and less_busy), "random", or "turn". With own, a balancer adds what it has
    sent since the report to what the report says (for "two" with the less_busy of the practice answer). Returns
    the mean wait, the wait that 99 requests in 100 stay under, the longest line of waiting requests, and the number
    of requests that were started. The requests and their work are the same for every way of picking."""
    from two_choices import practice_answer
    from two_choices.solution import least_of_all, less_busy, two_at_random

    world, picker = random.Random(seed), random.Random(seed + 1)
    names = [f"r{place + 1:02d}" for place in range(replicas)]
    rate = RUN["load"] * replicas * RUN["slots"] / MEAN_WORK
    running = {name: [] for name in names}
    waiting = {name: [] for name in names}
    report = {name: 0 for name in names}
    sent = [{name: 0 for name in names} for _ in range(balancers)]
    told, longest, arrivals = [], 0, 0
    for tick in range(RUN["ticks"]):
        if tick % every == 0:
            report = {name: len(running[name]) + len(waiting[name]) for name in names}
            sent = [{name: 0 for name in names} for _ in range(balancers)]
        for _ in range(int(rate) + (1 if world.random() < rate - int(rate) else 0)):
            mine = sent[arrivals % balancers]
            if policy == "turn":
                target = names[arrivals % replicas]
            elif policy == "random":
                target = names[int(picker.random() * replicas)]
            elif policy == "least":
                target = least_of_all({name: report[name] + mine[name] for name in names} if own else report)
            else:
                first, second = two_at_random(names, picker)
                target = practice_answer.less_busy(report, mine, first, second) if own else less_busy(report, first, second)
            arrivals += 1
            mine[target] += 1
            waiting[target].append((tick, work(world)))
        for name in names:
            while len(running[name]) < RUN["slots"] and waiting[name]:
                arrived, need = waiting[name].pop(0)
                told.append(tick - arrived)
                running[name].append(need)
            running[name] = [left - 1 for left in running[name] if left > 1]
            longest = max(longest, len(waiting[name]))
    told.sort()
    return round(sum(told) / len(told), 2), told[int(0.99 * len(told))], longest, len(told)
