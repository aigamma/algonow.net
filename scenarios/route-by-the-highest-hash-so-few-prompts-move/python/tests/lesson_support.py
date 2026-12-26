"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the hash and the two ways to route made another way, a ring of
hashes with several points for each replica (a rival of the highest hash),
seeded prompt names, a seeded stream of requests, and the built-in hash of a
text as other Python processes see it."""
import bisect
import hashlib
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "highest_hash"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 9201, "prompts": 10000, "requests": 30000, "warm": 20000, "distinct": 2000}
TENANTS = ["acme", "bolt", "core", "dune", "echo", "fern", "gale", "hale", "iris", "jade", "kite", "lark"]
APPS = ["support", "sales", "billing", "search", "review", "intake", "triage", "summary", "translate", "onboarding", "notes", "agent"]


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


def number_another_way(text):
    """The number of a text another way: the 32 bytes of its SHA-256 hash,
    read as one number with the first byte as the highest."""
    return int.from_bytes(hashlib.sha256(text.encode("utf-8")).digest(), "big")


def by_remainder_another_way(prompt, replicas):
    """Routing by remainder another way, with divmod."""
    return replicas[divmod(number_another_way(prompt), len(replicas))[1]]


def by_highest_another_way(prompt, replicas):
    """Routing by the highest hash another way: the replicas sorted by
    their hash with the prompt, and the last one taken."""
    return sorted(replicas, key=lambda replica: number_another_way(f"{replica}:{prompt}"))[-1]


def ring(replicas, points):
    """A ring of hashes: `points` places for each replica, sorted."""
    return sorted((number_another_way(f"{replica}#{point}"), replica) for replica in replicas for point in range(points))


def by_ring(prompt, places):
    """The replica of the first place on the ring at or after the hash of
    the prompt, and the first place of all when there is none after it."""
    at = bisect.bisect_left(places, (number_another_way(prompt), ""))
    return places[at % len(places)][1]


def names(seed=RUN["seed"], count=RUN["prompts"]):
    """Seeded prompt names, all different."""
    rng = random.Random(seed)
    out = []
    taken = set()
    while len(out) < count:
        name = f"{rng.choice(TENANTS)}-{rng.choice(APPS)}-{rng.randrange(100000)}"
        if name not in taken:
            taken.add(name)
            out.append(name)
    return out


def stream(seed=RUN["seed"] + 1):
    """A seeded stream of requests: 30,000 requests for 2,000 prompts, of
    which a few are asked for far more often than the rest."""
    rng = random.Random(seed)
    some = names(seed, RUN["distinct"])
    weights = [1 / (place + 10) for place in range(len(some))]
    return rng.choices(some, weights=weights, k=RUN["requests"])


def seen_before(requests, replicas_at, choose):
    """For each request whether its replica has seen its prompt before.
    `replicas_at` gives the list of replicas for the number of a request."""
    seen = {}
    hits = []
    for number, prompt in enumerate(requests):
        replica = choose(prompt, replicas_at(number))
        known = seen.setdefault(replica, set())
        hits.append(prompt in known)
        known.add(prompt)
    return hits


def builtin_places(text, replicas, seeds):
    """The place that the built-in hash of a text gives, divided by a number
    of replicas with the remainder taken, in a new Python process for each
    seed of the hash."""
    out = []
    for seed in seeds:
        env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
        env["PYTHONHASHSEED"] = str(seed)
        result = subprocess.run([sys.executable, "-S", "-c", f"print(hash({text!r}) % {replicas})"], env=env, capture_output=True, text=True, timeout=60)
        out.append(int(result.stdout))
    return out
