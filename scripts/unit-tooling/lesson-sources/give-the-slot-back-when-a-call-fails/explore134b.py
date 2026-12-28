"""More exploration: limits, and a slot that expires by itself."""
import sys, time, heapq, threading, asyncio
sys.path.insert(0, '.')
from explore134 import plan, tally, per, dead_from, except_exception
from slot_back.solution import as_shipped, by_the_rule
import explore134

def overlapping(handle, requests, limit, clocked=False):
    """As in explore134, with the clock of the world given to a handler that asks for it."""
    store = {"limit": limit, "taken": 0}
    events = [(arrive, 1, place) for place, (arrive, lasts, fate) in enumerate(requests)]
    heapq.heapify(events)
    handed, gates, outcomes = threading.Semaphore(0), {}, [None] * len(requests)
    seen = {"now": 0.0, "most": 0, "running": 0, "most_running": 0}
    store["clock"] = lambda: seen["now"]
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
            raise TimeoutError()
        if fate == "reset":
            raise ConnectionError()
        if fate == "cancel":
            raise asyncio.CancelledError()
        return "answer"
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

def leased(seconds):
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

requests = plan(13401)
print("limits, as shipped and rule")
for limit in (4, 8, 16, 32):
    for label, handle in (("rule", by_the_rule), ("shipped", as_shipped), ("except", except_exception)):
        outcomes, taken, most, running = overlapping(handle, requests, limit)
        print(f"  limit {limit:2d} {label:8s} {tally(outcomes)} dead from {dead_from(outcomes)} most running {running}")
print("leases")
for seconds in (1.0, 2.0, 3.0, 5.0, 10.0, 30.0):
    outcomes, taken, most, running = overlapping(leased(seconds), requests, 8)
    print(f"  lease {seconds:4.1f} {tally(outcomes)} most running {running} dead from {dead_from(outcomes)}")
lasts = sorted(l for a, l, f in requests)
print("call lengths: min", lasts[0], "median", lasts[len(lasts) // 2], "max", lasts[-1], "over 1.7:", sum(1 for l in lasts if l > 1.7))
