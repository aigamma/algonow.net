"""Shared by the lesson's tests: where the files are, how to run one alone,
a seeded world of requests whose calls overlap, and three other ways of
giving a slot back that the lesson is compared with. The lesson files do
not import this module, and they run without it."""
import asyncio
import functools
import heapq
import math
import pathlib
import random
import subprocess
import sys
import tempfile
import threading

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "slot_back"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 6,000 requests, about 3 a second, each with a call that
# lasts 0.3 to 1.7 seconds, and a gateway with 8 slots. Of 1,000 calls about
# 6 run out of time, after 3 seconds, about 2 lose their connection, and
# about 4 are cancelled part way, as when a client goes away. A cancelled
# call ends with asyncio.CancelledError, the error that a cancelled task
# meets in an asyncio server. All of this is made up: it shows what each way
# of giving a slot back does when calls overlap and some of them fail, and
# not how any real gateway is loaded.
RUN = {"seed": 13401, "requests": 6000, "rate": 3.0, "limit": 8, "timeouts": 0.006, "resets": 0.002, "cancels": 0.004}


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


@functools.lru_cache(maxsize=None)
def plan(seed=RUN["seed"], count=RUN["requests"]):
    """Every request of the seeded run: when it arrives, how long its call lasts, and how the call ends."""
    rng = random.Random(seed)
    now, out = 0.0, []
    for _ in range(count):
        now += -math.log(1.0 - rng.random()) / RUN["rate"]
        lasts = 0.3 + 1.4 * rng.random()
        draw = rng.random()
        fate = "answer"
        if draw < RUN["timeouts"]:
            fate, lasts = "timeout", 3.0
        elif draw < RUN["timeouts"] + RUN["resets"]:
            fate = "reset"
        elif draw < RUN["timeouts"] + RUN["resets"] + RUN["cancels"]:
            fate, lasts = "cancel", lasts * rng.random()
        out.append((round(now, 4), round(lasts, 4), fate))
    return tuple(out)


def overlapping(handle, requests, limit):
    """Run the requests through `handle` with calls that overlap, on a clock that is counted and not waited for.

    Each request runs in a thread of its own, and one thread runs at a time: a thread hands over when its call
    begins to wait, and it gets its turn back when the clock reaches the end of the call. Nothing depends on how
    fast the machine is, so the run is the same every time. A call ends as the plan says: with an answer, with
    TimeoutError, with ConnectionError, or with asyncio.CancelledError.

    What became of each request, the slots still taken at the end, the most calls that ran at once, the most slots
    that the count showed, and whether the count was the number of running calls at every moment."""
    store = {"limit": limit, "taken": 0, "timeouts": 0}
    events = [(arrive, 1, place) for place, (arrive, lasts, fate) in enumerate(requests)]
    heapq.heapify(events)
    handed, gates, outcomes = threading.Semaphore(0), {}, [None] * len(requests)
    seen = {"now": 0.0, "running": 0, "most": 0, "most_taken": 0, "same": True}
    store["clock"] = lambda: seen["now"]

    def call(place):
        arrive, lasts, fate = requests[place]
        seen["running"] += 1
        heapq.heappush(events, (seen["now"] + lasts, 0, place))
        gates[place] = threading.Event()
        handed.release()
        if not gates[place].wait(60):
            raise RuntimeError("the world stopped")
        seen["running"] -= 1
        if fate == "timeout":
            raise TimeoutError(f"{place}: no answer in time")
        if fate == "reset":
            raise ConnectionError(f"{place}: the connection was closed")
        if fate == "cancel":
            raise asyncio.CancelledError()
        return f"answer to {place}"

    def work(place):
        try:
            outcomes[place] = "refused" if handle(store, place, call) is None else "answered"
        except (TimeoutError, ConnectionError):
            outcomes[place] = "failed"
        except asyncio.CancelledError:
            outcomes[place] = "cancelled"
        except BaseException as problem:  # a broken version must be reported, and must not stop the world
            outcomes[place] = f"crashed: {problem!r}"
        handed.release()

    while events:
        seen["now"], kind, place = heapq.heappop(events)
        if kind == 1:
            threading.Thread(target=work, args=(place,), daemon=True).start()
        else:
            gates[place].set()
        if not handed.acquire(timeout=60):
            raise RuntimeError("a request never came back")
        seen["most"] = max(seen["most"], seen["running"])
        seen["most_taken"] = max(seen["most_taken"], store["taken"])
        seen["same"] = seen["same"] and store["taken"] == seen["running"]
    return {"outcomes": tuple(outcomes), "taken": store["taken"], "most": seen["most"], "most_taken": seen["most_taken"], "same": seen["same"], "timeouts": store["timeouts"]}


def except_exception(store, request, call):
    """The repair that is often written first: catch the error, give the slot back, and raise it again."""
    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        answer = call(request)
    except Exception:
        store["taken"] -= 1
        raise
    store["taken"] -= 1
    return answer


def taken_inside_try(store, request, call):
    """A version with the slot taken inside try: a request that gets no slot still runs finally, and gives back a
    slot that it never took."""
    try:
        if store["taken"] >= store["limit"]:
            return None
        store["taken"] += 1
        return call(request)
    finally:
        store["taken"] -= 1


def leased(seconds):
    """A handler whose slots expire by themselves: a slot is given back on the line after the call, as shipped, and
    a slot that is still taken `seconds` after it was taken counts as free again."""
    def handle(store, request, call):
        now = store["clock"]()
        leases = store.setdefault("leases", [])
        leases[:] = [lease for lease in leases if lease[0] > now]
        if len(leases) >= store["limit"]:
            return None
        mine = [now + seconds, request]
        leases.append(mine)
        store["taken"] = len(leases)
        answer = call(request)
        if mine in leases:
            leases.remove(mine)
        store["taken"] = len(leases)
        return answer
    return handle


@functools.lru_cache(maxsize=None)
def world(name, limit=RUN["limit"], seed=RUN["seed"], count=RUN["requests"]):
    """One way of handling a request in the seeded run, by name: the two of the lesson, the practice answer, the
    repair with except Exception, the slot taken inside try, or slots that expire after a number of seconds."""
    from slot_back import practice_answer
    from slot_back.solution import as_shipped, by_the_rule
    handlers = {"shipped": as_shipped, "rule": by_the_rule, "answer": practice_answer.handle, "except": except_exception, "inside": taken_inside_try}
    handle = leased(float(name.split()[1])) if name.startswith("expire ") else handlers[name]
    return overlapping(handle, plan(seed, count), limit)


def tally(outcomes):
    """How many requests had each outcome."""
    out = {}
    for outcome in outcomes:
        out[outcome] = out.get(outcome, 0) + 1
    return out


def refused_per(outcomes, size):
    """The refused requests in each run of `size` requests."""
    return [sum(1 for outcome in outcomes[start:start + size] if outcome == "refused") for start in range(0, len(outcomes), size)]


def all_refused_from(outcomes):
    """The number of the first request from which every request is refused, or None."""
    place = len(outcomes)
    while place > 0 and outcomes[place - 1] == "refused":
        place -= 1
    return place + 1 if place < len(outcomes) else None


def killed_in_try():
    """Start a process that takes a slot, says so, and waits inside try, with a finally that would say that the
    slot was given back. Kill it while it waits. What it printed."""
    code = ("import sys, time\n"
            "print('slot taken', flush=True)\n"
            "try:\n"
            "    time.sleep(120)\n"
            "finally:\n"
            "    print('slot given back', flush=True)\n")
    child = subprocess.Popen([sys.executable, "-I", "-S", "-c", code], stdout=subprocess.PIPE, text=True)
    first = child.stdout.readline()
    child.kill()
    rest = child.stdout.read()
    child.wait(30)
    child.stdout.close()
    return first, rest
