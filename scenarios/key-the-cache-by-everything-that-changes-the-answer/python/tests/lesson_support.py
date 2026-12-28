"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded day of requests to a gateway that keeps answers in a cache. The
lesson files do not import this module, and they run without it."""
import functools
import itertools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "cache_key"
FIXTURES = HERE.parent / "fixtures"

# The seeded day. 20,000 requests come in over a day. Each asks one of 3,000 questions, the first of them far more
# often than the last: question number n is asked in proportion to 1 over n. Three tenants send 5, 3 and 2 of 10
# requests. In the first half of the day every request goes to the model m1; in the second half 1 request in 10 goes
# to a new model m2. From six tenths of the day on, the system prompt has its second version. And 15 requests in 100
# ask for an answer of 50 tokens at most, where the others allow 200. The answer of the model depends on all of
# these, and on nothing else.
#
# The requests are made up: the numbers show what each way of making a key does on this day, and not how many
# requests of a real gateway repeat.
RUN = {"seed": 17001, "requests": 20000, "questions": 3000, "tenants": (("acme", 5), ("bolt", 3), ("crest", 2)), "new_model": (0.5, 0.1), "new_system": 0.6, "short": 0.15,
       "warm": 0.2}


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
def day(seed=RUN["seed"], warm=0.0):
    """The requests of one seeded day, in the order they come in. With warm, that share of the requests asks for
    answers that vary, with a temperature of 0.8."""
    rng = random.Random(seed)
    names, shares = [name for name, share in RUN["tenants"]], [share for name, share in RUN["tenants"]]
    summed = list(itertools.accumulate(1 / (rank + 1) for rank in range(RUN["questions"])))
    made = []
    for number in range(RUN["requests"]):
        when = number / RUN["requests"]
        tenant = rng.choices(names, shares)[0]
        model = "m2" if when >= RUN["new_model"][0] and rng.random() < RUN["new_model"][1] else "m1"
        system = "s2" if when >= RUN["new_system"] else "s1"
        limit = 50 if rng.random() < RUN["short"] else 200
        question = rng.choices(range(RUN["questions"]), cum_weights=summed)[0]
        heat = 0.8 if rng.random() < warm else 0
        made.append({"id": number, "when": when, "tenant": tenant, "model": model, "system": system, "params": {"temperature": heat, "max_tokens": limit}, "prompt": f"question {question}"})
    return made


def exact(request):
    """The second way to make a key, without JSON and without a hash: the fields themselves, side by side."""
    return (request["tenant"], request["model"], request["system"], request["params"].get("temperature"), request["params"]["max_tokens"], request["prompt"])


def deploys(request):
    """What a flush at every deploy looks at: the version of the system prompt, and whether the new model is out."""
    return (request["system"], request["when"] >= RUN["new_model"][0])


def served(requests, key, made_for, flush=None, life=None):
    """The cache of the worked example with two things it does not have: it can be emptied whenever a mark of the
    request changes, and an answer can be too old to be used. The same pairs as serve gives."""
    cache, out, last = {}, [], None
    for request in requests:
        if flush is not None and flush(request) != last:
            cache, last = {}, flush(request)
        name = key(request)
        if name in cache and (life is None or request["when"] - cache[name][1] <= life):
            out.append((True, cache[name][0]))
        else:
            cache[name] = (made_for(request), request["when"])
            out.append((False, cache[name][0]))
    return out


@functools.lru_cache(maxsize=None)
def measured():
    """Every way of making the key on the seeded day, as [answered from the cache, of those with an answer made for
    other settings, calls of the model]."""
    from cache_key import solution
    requests = day()
    ways = {
        "prompt": solution.serve(requests, solution.by_prompt),
        "everything": solution.serve(requests, solution.by_all),
        "prompt, emptied at a deploy": served(requests, solution.by_prompt, solution.made_for, flush=deploys),
        "prompt and tenant": solution.serve(requests, lambda request: (request["tenant"], request["prompt"])),
        "prompt and tenant, emptied at a deploy": served(requests, lambda request: (request["tenant"], request["prompt"]), solution.made_for, flush=deploys),
        "prompt, kept for a hundredth of the day": served(requests, solution.by_prompt, solution.made_for, life=0.01),
        "everything and the id": solution.serve(requests, lambda request: (request["id"], solution.by_all(request))),
    }
    found = {}
    for name, pairs in ways.items():
        hits, other = solution.counted(requests, pairs)
        found[name] = [hits, other, len(requests) - hits]
    return found
