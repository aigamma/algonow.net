"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the calls and answers of a list of requests found another way
(one prompt at a time, as stretches of time during which a call is in
flight), and a seeded stream of requests in which some prompts are asked
far more often than others."""
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "single_flight"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
STREAM = {"seed": 6801, "requests": 20000, "prompts": 2000, "each_second": 20.0, "duration": 3.0}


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


def by_prompt(requests, duration, share, ttl=None):
    """The calls and the answers another way. The requests of each prompt
    are looked at by themselves, since one prompt does not touch another.
    With `share`, a request that arrives while a call for its prompt is in
    flight is answered when that call is done; without it, such a request
    makes a call of its own. With `ttl`, an answer may be used for that
    many seconds after its call is done. Returns (calls, answers) with the
    answers in the order of the requests."""
    places = {}
    for place, (arrival, prompt) in enumerate(requests):
        places.setdefault(prompt, []).append(place)
    answers = [None] * len(requests)
    calls = 0
    for prompt, where in places.items():
        first_done = None       # when the answer first reached the cache (what shipped keeps this)
        ends = []               # when each call for this prompt is done (for what shipped with a time to live)
        done = None             # when the call that is in flight, or the last one, is done (the rule keeps this)
        for place in where:
            arrival = requests[place][0]
            if share:
                if done is not None and arrival < done:
                    answers[place] = ("wait", done)
                elif done is not None and (ttl is None or arrival - done <= ttl):
                    answers[place] = ("cache", arrival)
                else:
                    calls += 1
                    done = arrival + duration
                    answers[place] = ("call", done)
            elif ttl is None:
                if first_done is not None and first_done <= arrival:
                    answers[place] = ("cache", arrival)
                else:
                    calls += 1
                    if first_done is None:
                        first_done = arrival + duration
                    answers[place] = ("call", arrival + duration)
            else:
                # Without sharing and with a time to live: an answer is in the cache from the end of any call for ttl seconds.
                usable = [end for end in ends if end <= arrival and arrival - end <= ttl]
                if usable:
                    answers[place] = ("cache", arrival)
                else:
                    calls += 1
                    ends.append(arrival + duration)
                    answers[place] = ("call", arrival + duration)
    return calls, answers


def burst(seed, count, seconds, prompt="one question"):
    """`count` requests for one prompt that nobody has asked before, at
    random moments within `seconds`, in the order they arrive."""
    rng = random.Random(seed)
    return [(moment, prompt) for moment in sorted(round(rng.uniform(0, seconds), 3) for _ in range(count))]


def stream(seed=STREAM["seed"], count=STREAM["requests"], prompts=STREAM["prompts"], each_second=STREAM["each_second"]):
    """`count` requests in the order they arrive. The gaps between them are
    random, `each_second` requests a second on average, and the prompts are
    drawn so that a few are asked very often and most of them rarely."""
    rng = random.Random(seed)
    weights = [1 / (rank + 1) for rank in range(prompts)]
    clock = 0.0
    out = []
    for prompt in rng.choices(range(prompts), weights=weights, k=count):
        clock += rng.expovariate(each_second)
        out.append((round(clock, 3), f"prompt {prompt}"))
    return out
