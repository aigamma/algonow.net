"""Exploration for lesson 134: a seeded world with calls that overlap, driven through the lesson's own functions.
Run from the lesson's python directory with PYTHONPATH=src."""
import asyncio
import heapq
import math
import random
import sys
import threading
import time

from slot_back.solution import as_shipped, by_the_rule


def plan(seed=13401, count=6000, rate=3.0, timeouts=0.006, resets=0.002, cancels=0.004):
    """Every request of the world: when it arrives, how long its call lasts, and how the call ends."""
    rng = random.Random(seed)
    now, out = 0.0, []
    for place in range(count):
        now += -math.log(1.0 - rng.random()) / rate
        lasts = 0.3 + 1.4 * rng.random()
        draw = rng.random()
        fate = "answer"
        if draw < timeouts:
            fate, lasts = "timeout", 3.0
        elif draw < timeouts + resets:
            fate = "reset"
        elif draw < timeouts + resets + cancels:
            fate, lasts = "cancel", lasts * rng.random()
        out.append((round(now, 4), round(lasts, 4), fate))
    return out


def overlapping(handle, requests, limit):
    """Run the requests through `handle` with calls that overlap. Each request runs in a thread of its own, and
    one thread runs at a time: a thread hands over when its call begins to wait, and gets its turn back when the
    clock of the world reaches the end of the call. So the run is the same every time."""
    store = {"limit": limit, "taken": 0}
    events = [(arrive, 1, place) for place, (arrive, lasts, fate) in enumerate(requests)]
    heapq.heapify(events)
    handed, gates, outcomes = threading.Semaphore(0), {}, [None] * len(requests)
    seen = {"now": 0.0, "most": 0, "running": 0, "most_running": 0}

    def call(place):
        arrive, lasts, fate = requests[place]
        seen["running"] += 1
        seen["most_running"] = max(seen["most_running"], seen["running"])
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
        except BaseException as problem:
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
        seen["most"] = max(seen["most"], store["taken"])
    return outcomes, store["taken"], seen["most"], seen["most_running"]


def except_exception(store, request, call):
    """A repair that is often written first: catch the error, give the slot back, and raise it again."""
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


def tally(outcomes):
    out = {}
    for outcome in outcomes:
        out[outcome] = out.get(outcome, 0) + 1
    return out


def per(outcomes, size=500):
    return [sum(1 for outcome in outcomes[start:start + size] if outcome == "refused") for start in range(0, len(outcomes), size)]


def dead_from(outcomes):
    """The first request from which every request is refused, or None."""
    place = len(outcomes)
    while place > 0 and outcomes[place - 1] == "refused":
        place -= 1
    return place + 1 if place < len(outcomes) else None


if __name__ == "__main__":
    for seed in (13401, 13402, 13403):
        requests = plan(seed)
        fates = tally([fate for arrive, lasts, fate in requests])
        print("seed", seed, "fates", fates, "last arrival", requests[-1][0])
        for label, handle, limit in (("no limit", by_the_rule, 10 ** 9), ("rule", by_the_rule, 8), ("shipped", as_shipped, 8), ("except Exception", except_exception, 8)):
            start = time.perf_counter()
            outcomes, taken, most, most_running = overlapping(handle, requests, limit)
            print(f"  {label:17s} {tally(outcomes)} taken at end {taken} most taken {most} most running {most_running} dead from {dead_from(outcomes)} [{time.perf_counter() - start:.2f} s]")
            print(f"  {'':17s} refused per 500: {per(outcomes)}")
