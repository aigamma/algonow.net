"""Shared by the lesson's tests: where the files are, how to run one alone,
and two thousand seeded tickets with four samples each. The lesson files do
not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

from per_token import solution

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "per_token"
FIXTURES = HERE.parent / "fixtures"

# The seeded tickets. For each ticket the teacher writes four samples. A sample is one of three kinds, and its text
# here is the name of its kind: an answer of 4 to 30 tokens, a stub of 2 to 6 tokens (a text like "Thanks."), or a
# ramble of 15 to 40 tokens. The log probability of a token is minus a number drawn from an exponential distribution
# whose mean is 0.30 for an answer and for a stub, and 0.80 for a ramble: per token, a stub is as likely as an
# answer. All of it is made up. The numbers show what each way of comparing does to samples of different lengths,
# and not what any real teacher writes.
RUN = {"seed": 15501, "tickets": 2000, "samples": 4}
KINDS = {"answer": (4, 30, 0.30), "stub": (2, 6, 0.30), "ramble": (15, 40, 0.80)}
SHARES = (("answer", 0.5), ("stub", 0.2), ("ramble", 0.3))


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
def world(seed=RUN["seed"], each=RUN["samples"], stub=KINDS["stub"][2]):
    """The samples of every ticket, in the shape that the lesson's functions take: a text and a list of log
    probabilities."""
    kinds = dict(KINDS)
    kinds["stub"] = (KINDS["stub"][0], KINDS["stub"][1], stub)
    rng = random.Random(seed)
    tickets = []
    for _ in range(RUN["tickets"]):
        samples = []
        for _ in range(each):
            draw, kind = rng.random(), SHARES[-1][0]
            for name, share in SHARES:
                if draw < share:
                    kind = name
                    break
                draw -= share
            low, high, mean = kinds[kind]
            samples.append((kind, [-rng.expovariate(1 / mean) for _ in range(rng.randint(low, high))]))
        tickets.append(samples)
    return tuple(tickets)


def told(tickets, picks):
    """What a list of picks looks like: how many of each kind, how often the pick is as short as the shortest sample
    of its ticket (counted by the lesson's own function), the tokens of all picks, and in how many of the tickets
    that have an answer the pick is one."""
    out = {"answer": 0, "stub": 0, "ramble": 0, "tokens": 0, "with an answer": 0, "answer kept": 0, "short": 0}
    for samples, pick in zip(tickets, picks, strict=True):
        out[pick[0]] += 1
        out["tokens"] += len(pick[1])
        out["short"] += len(pick[1]) <= KINDS["stub"][1]
        if any(text == "answer" for text, logprobs in samples):
            out["with an answer"] += 1
            out["answer kept"] += pick[0] == "answer"
    out["shortest"] = solution.shortest_kept(list(tickets), picks)
    return out


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], each=RUN["samples"], stub=KINDS["stub"][2]):
    """Every ticket's samples compared with the lesson's own functions: by the total, and per token."""
    tickets = world(seed, each, stub)
    every = [sample for samples in tickets for sample in samples]
    return {"samples": len(every), "tokens": sum(len(logprobs) for text, logprobs in every), "kinds": {kind: sum(text == kind for text, logprobs in every) for kind in KINDS},
            "short samples": sum(len(logprobs) <= KINDS["stub"][1] for text, logprobs in every), "with a stub": sum(any(text == "stub" for text, logprobs in samples) for samples in tickets),
            "shipped": told(tickets, solution.kept(list(tickets), solution.total)), "rule": told(tickets, solution.kept(list(tickets), solution.per_token))}


@functools.lru_cache(maxsize=None)
def practiced(module_name, least, seed=RUN["seed"]):
    """The same tickets with a practice file: long_enough first, and then the highest log probability per token.
    Also in how many tickets every answer was among the samples that were left out."""
    module = __import__(f"per_token.{module_name}", fromlist=["long_enough"])
    tickets = world(seed)
    picks, lost = [], 0
    for samples in tickets:
        pool = module.long_enough(list(samples), least)
        picks.append(max(pool, key=module.per_token))
        answers = [sample for sample in samples if sample[0] == "answer"]
        lost += bool(answers) and all(sample not in pool for sample in answers)
    out = told(tickets, picks)
    out["answers left out"] = lost
    return out


@functools.lru_cache(maxsize=None)
def penalized(power, seed=RUN["seed"]):
    """The same tickets with a length penalty: the total divided by the number of tokens raised to a power. A power
    of 0 is the total, and a power of 1 is the lesson's rule."""
    tickets = world(seed)

    def score(sample):
        return solution.total(sample) / solution.tokens(sample) ** power

    return told(tickets, solution.kept(list(tickets), score))
