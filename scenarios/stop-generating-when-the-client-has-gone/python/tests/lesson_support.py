"""Shared by the lesson's tests: where the files are, how to run one alone,
the rule made another way, and a seeded queue of requests in front of four
model slots. The lesson files do not import this module, and they run
without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "gone_client"
FIXTURES = HERE.parent / "fixtures"

# The seeded queue: 3,000 requests that arrive at moments of chance, at a
# rate that would keep four model slots busy 95 percent of the time if
# every answer were made in full. An answer has 40 to 400 tokens, mostly
# short, and a slot makes one token in one unit of time. Three clients in
# ten leave, at a moment of chance within 400 units of their arrival, whether
# they are still waiting or already reading; the others stay. Requests are
# served in the order of arrival by the slot that is free first. All of
# this is made up.
RUN = {"seed": 12801, "requests": 3000, "slots": 4, "load": 0.95, "leave": 0.3, "patience": 400.0}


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


def rule_another_way(length, leaves_after, every):
    """The tokens that the rule makes, without a loop: the first look at or after the moment the client leaves
    ends the answer, if it comes before the answer is done."""
    if leaves_after is None:
        return length
    look = math.ceil(leaves_after / every) * every
    return look if look < length else length


def shared_another_way(length, callers, every):
    """A call with several callers ends as a call whose one client leaves when the last of them does."""
    if not callers:
        return 0
    return length if None in callers else rule_another_way(length, max(callers), every)


@functools.lru_cache(maxsize=None)
def arrivals(seed=RUN["seed"], count=RUN["requests"], load=RUN["load"], leave=RUN["leave"], patience=RUN["patience"], slots=RUN["slots"]):
    """Seeded requests: for each the moment it arrives, the length of its answer in tokens, the moment its
    client leaves or None for a client that stays, and for a later check the moment a second caller of the
    same call would leave."""
    rng = random.Random(seed)
    rate = load * slots / 160.0
    now, out = 0.0, []
    for _ in range(count):
        now += -math.log(1.0 - rng.random()) / rate
        length = 40 + int(360 * rng.random() ** 2)
        stays, moment, second_stays, second_moment = rng.random() >= leave, rng.random() * patience, rng.random() >= leave, rng.random() * patience
        out.append((now, length, None if stays else now + moment, None if second_stays else now + second_moment))
    return tuple(out)


def served(requests, make, slots=RUN["slots"], shared=0):
    """Serve the requests in the order of arrival, each by the slot that is free first. `make` is handed the
    length of the answer and the number of tokens its client is there for (None for a client that stays) and
    returns the number of tokens that are made. With `shared`, every request whose place in the queue is a
    multiple of it has a second caller, and `make` is handed a list for both. What comes back: the tokens made,
    the tokens read, the mean and the 95th percentile of the wait for a slot, the clients that had left before
    their first token, the clients that were there for the whole answer and got it, and the callers that were
    still there when their call was stopped."""
    free = [0.0] * slots
    made_all = read_all = gone_first = whole = cut_off = 0
    waits = []
    for place, (arrival, length, leaves, second) in enumerate(requests):
        slot = min(range(slots), key=lambda one: free[one])
        start = max(arrival, free[slot])
        there = None if leaves is None else max(0, int(leaves - start))
        if shared and place % shared == 0:
            callers = [there, None if second is None else max(0, int(second - start))]
            made = make(length, callers)
            last = None if None in callers else max(callers)
            cut_off += sum(1 for one in callers if made < length and (one is None or one > made))
        else:
            made = make(length, there)
            last = there
        free[slot] = start + made
        waits.append(start - arrival)
        made_all += made
        read_all += made if last is None else min(made, last)
        gone_first += there == 0
        whole += made == length and (there is None or there >= length)
    waits.sort()
    return {"made": made_all, "read": read_all, "unread": made_all - read_all, "wait": round(sum(waits) / len(waits), 1), "wait 95": round(waits[int(0.95 * len(waits))], 1), "gone first": gone_first, "whole": whole, "cut off": cut_off}
