"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded hour of requests to one model slot. The lesson files do not
import this module, and they run without it."""
import contextlib
import functools
import pathlib
import random
import subprocess
import sys
import tempfile
from unittest import mock

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "due_time"
FIXTURES = HERE.parent / "fixtures"

# The seeded hour. One model slot serves three kinds of requests. Chat comes at one request in two seconds and
# needs a second of work on average, embedding jobs come at 15 in 100 seconds with a second of work, and batch jobs
# at 3 in 100 seconds with four seconds of work: together the slot is busy for three quarters of the time. For ten
# minutes, from second 1,200 to second 1,800, chat comes 1.6 times as fast, and then more work comes than the slot
# can do. Requests come at random moments (the gaps are drawn from an exponential distribution), and the work of a
# request is between half and one and a half times the mean of its kind. Times are whole milliseconds, so that no
# sum of them is rounded.
#
# The traffic is made up; the numbers show what each way of choosing the next request does to the wait of each
# kind when chat alone can keep the slot busy for a while.
RUN = {"seed": 16401, "seconds": 3600, "burst": (1200, 1800), "faster": 1.6}
RATES = {"chat": (0.50, 1.0), "embed": (0.15, 1.0), "batch": (0.03, 4.0)}
LEVEL = {"chat": 0, "embed": 1, "batch": 2}
# A wait that is too long for a kind, in seconds: somebody sits in front of a chat request.
TOO_LONG = {"chat": 10, "embed": 120, "batch": 300}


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
def traffic(seed=RUN["seed"], faster=RUN["faster"]):
    """The requests of one seeded hour, in the order in which they come. Times are in milliseconds."""
    rng = random.Random(seed)
    first, last = RUN["burst"]
    found = []
    for kind, (rate, mean) in RATES.items():
        clock = 0.0
        while True:
            clock += rng.expovariate(rate * (faster if kind == "chat" and first <= clock < last else 1.0))
            if clock >= RUN["seconds"]:
                break
            found.append({"id": f"{kind[0]}{len(found)}", "at": int(clock * 1000), "kind": kind, "work": int(mean * rng.uniform(0.5, 1.5) * 1000)})
    return tuple(sorted(found, key=lambda request: (request["at"], request["id"])))


def slowly(requests, key, tenth=0):
    """The second calculation: one slot serves the requests, and the next one is found by looking at every waiting
    request, under a key that may depend on the clock. With tenth, every tenth turn goes to the request that came
    first. Returns the start of each request by id, in the order of service."""
    waiting, starts, clock, place, turn = [], {}, 0, 0, 0
    while place < len(requests) or waiting:
        if not waiting and requests[place]["at"] > clock:
            clock = requests[place]["at"]
        while place < len(requests) and requests[place]["at"] <= clock:
            waiting.append((place, requests[place]))
            place += 1
        turn += 1
        chosen = min(waiting) if tenth and turn % tenth == 0 else min(waiting, key=lambda entry: (key(entry[1], clock), entry[0]))
        waiting.remove(chosen)
        starts[chosen[1]["id"]] = clock
        clock += chosen[1]["work"]
    return starts


def strict(request, clock=0):
    """As shipped: the level of the kind."""
    return LEVEL[request["kind"]]


def due_with(patience):
    """A key: the moment of arrival plus so many seconds a level."""
    return lambda request, clock=0: request["at"] + LEVEL[request["kind"]] * patience * 1000


def promoted(after):
    """A key that changes: a request counts as chat once it has waited so many seconds a level."""
    return lambda request, clock: (0 if clock - request["at"] >= LEVEL[request["kind"]] * after * 1000 else LEVEL[request["kind"]], request["at"])


def aged(patience):
    """A key that changes at every turn: the level in seconds of patience, less the time waited."""
    return lambda request, clock: LEVEL[request["kind"]] * patience * 1000 - (clock - request["at"])


def waits(requests, starts):
    """Per kind, the waits of its requests in milliseconds, in order of size."""
    found = {kind: [] for kind in LEVEL}
    for request in requests:
        found[request["kind"]].append(starts[request["id"]] - request["at"])
    return {kind: sorted(values) for kind, values in found.items()}


def told(requests, starts):
    """Per kind: the wait that 95 in 100 requests stay under, the longest wait, both in seconds to one place, and
    the number of requests that wait too long. And the mean wait of all requests."""
    out = {}
    for kind, values in waits(requests, starts).items():
        out[kind] = [round(values[int(0.95 * len(values))] / 1000, 1), round(values[-1] / 1000, 1), sum(1 for value in values if value > TOO_LONG[kind] * 1000)]
    everyone = [starts[request["id"]] - request["at"] for request in requests]
    out["all"] = round(sum(everyone) / len(everyone) / 1000, 1)
    return out


@contextlib.contextmanager
def patience_of(module, seconds):
    """The lesson module with the patience of the seeded hour, in milliseconds: so many seconds a level."""
    with mock.patch.dict(module.PATIENCE, {kind: level * seconds * 1000 for kind, level in LEVEL.items()}):
        yield


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], faster=RUN["faster"]):
    """The seeded hour served in every way. The two ways of the lesson are served by the lesson's own function."""
    from due_time import solution
    requests = list(traffic(seed, faster))
    out = {"requests": len(requests), "kinds": {kind: sum(1 for request in requests if request["kind"] == kind) for kind in LEVEL},
           "load": round(sum(request["work"] for request in requests) / (RUN["seconds"] * 1000), 3),
           "in burst": round(sum(request["work"] for request in requests if RUN["burst"][0] * 1000 <= request["at"] < RUN["burst"][1] * 1000) / ((RUN["burst"][1] - RUN["burst"][0]) * 1000), 3)}
    shipped = solution.served(requests, solution.level)
    out["shipped"] = told(requests, shipped)
    out["shipped twice"] = list(shipped.items()) == list(slowly(requests, strict).items())
    for seconds in (30, 60, 120):
        with patience_of(solution, seconds):
            starts = solution.served(requests, solution.due)
        out[("rule", seconds)] = told(requests, starts)
        out[("rule twice", seconds)] = list(starts.items()) == list(slowly(requests, due_with(seconds)).items())
        out[("aged", seconds)] = list(starts) == list(slowly(requests, aged(seconds)))
        out[("promoted", seconds)] = told(requests, slowly(requests, promoted(seconds)))
    with patience_of(solution, 0):
        first_come = solution.served(requests, solution.due)
    out["first come"] = told(requests, first_come)
    out["first come is the order of arrival"] = list(first_come) == [request["id"] for request in requests]
    with patience_of(solution, RUN["seconds"]):
        out["a patience of an hour is the shipped order"] = list(solution.served(requests, solution.due)) == list(shipped)
    for tenth in (10, 5):
        out[("turn", tenth)] = told(requests, slowly(requests, strict, tenth))
    return out


def looked_at(requests, key):
    """How many keys are worked out when every waiting request gets a new key at every turn: the waiting requests
    of every turn, added up."""
    waiting, clock, place, looked = [], 0, 0, 0
    while place < len(requests) or waiting:
        if not waiting and requests[place]["at"] > clock:
            clock = requests[place]["at"]
        while place < len(requests) and requests[place]["at"] <= clock:
            waiting.append((place, requests[place]))
            place += 1
        looked += len(waiting)
        chosen = min(waiting, key=lambda entry: (key(entry[1], clock), entry[0]))
        waiting.remove(chosen)
        clock += chosen[1]["work"]
    return looked


@functools.lru_cache(maxsize=None)
def cut_short(seconds=120):
    """The batch job that waits longest as shipped, and its wait both ways when every request that comes after its
    due time is left out of the hour."""
    from due_time import solution
    requests = list(traffic())
    shipped = solution.served(requests, solution.level)
    job = max((request for request in requests if request["kind"] == "batch"), key=lambda request: shipped[request["id"]] - request["at"])
    with patience_of(solution, seconds):
        ruled = solution.served(requests, solution.due)
        last = solution.due(job)
        early = [request for request in requests if request["at"] <= last]
        ruled_early = solution.served(early, solution.due)
    shipped_early = solution.served(early, solution.level)
    return {"job": job["id"], "at": round(job["at"] / 1000, 1), "due": round(last / 1000, 1), "left out": len(requests) - len(early), "shipped": round((shipped[job["id"]] - job["at"]) / 1000, 1), "rule": round((ruled[job["id"]] - job["at"]) / 1000, 1),
            "shipped, cut": round((shipped_early[job["id"]] - job["at"]) / 1000, 1), "rule, cut": round((ruled_early[job["id"]] - job["at"]) / 1000, 1), "the same start": ruled_early[job["id"]] == ruled[job["id"]]}


@functools.lru_cache(maxsize=None)
def practice_measured(seconds=120, own=10, every=5):
    """The seeded hour with a patience of its own, in seconds, on every fifth batch job: the waits of those jobs with
    both versions of the practice variation, and of the kinds with the answer."""
    from due_time import practice_answer, starter
    requests, batch = [], 0
    for request in traffic():
        request = dict(request)
        if request["kind"] == "batch":
            batch += 1
            if batch % every == 0:
                request["patience"] = own * 1000
        requests.append(request)
    urgent = [request for request in requests if "patience" in request]
    out = {"urgent": len(urgent)}
    for name, module in (("shipped", starter), ("answer", practice_answer)):
        with patience_of(module, seconds):
            starts = module.served(requests, module.due)
        found = sorted(starts[request["id"]] - request["at"] for request in urgent)
        out[name] = [round(found[int(0.95 * len(found))] / 1000, 1), round(found[-1] / 1000, 1), sum(1 for value in found if value > 60000)]
        out[(name, "kinds")] = told(requests, starts)
    return out
