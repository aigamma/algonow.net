"""Shared by the lesson's tests: where the files are, how to run one alone,
and seeded tickets with the answers of a teacher. The lesson files do not
import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "other_class"
FIXTURES = HERE.parent / "fixtures"

# The seeded world. A ticket belongs to one of four queues, or to none: 18 in 100 are a job application, an offer
# from an agency, a question from the press, or thanks. A ticket has one to three words of its kind, two to five
# words that say nothing, and in 15 of 100 cases a word of some queue as well, as real tickets have. The teacher is a
# stand-in: for a ticket of a queue it names the queue 95 times in 100 and another queue else; for a ticket of no
# queue it says so 85 times in 100, in one of seven ways, and names a queue else. 3,000 tickets with its answers are
# what the student learns from, and 6,000 more are served. A fifth kind of ticket that belongs to no queue, from a
# lawyer, is never among the 3,000 and is served apart, 600 times. For the practice variation the teacher writes
# the name of a queue untidily in 20 of 100 answers, with a capital, in capitals, with a full stop or with blanks
# around it, and in 3 of 100 answers for a ticket of a queue it names two queues. The tickets, the teacher and the
# shares are made up; the numbers show what a student does that was never shown such tickets, and not how many
# there are in real mail.
RUN = {"seed": 16101, "train": 3000, "serve": 6000, "new": 600, "share": 0.18}
QUEUES = {"billing": "refund invoice charge card payment bill receipt price".split(),
          "shipping": "parcel track late delivery courier address arrived lost".split(),
          "account": "password login email reset locked username profile access".split(),
          "returns": "return exchange broken damaged size replace faulty label".split()}
NONE = {"job": "job apply opening hiring resume position career interview".split(),
        "sales": "offer partnership demo software agency marketing leads proposal".split(),
        "press": "journalist article quote magazine story press comment editor".split(),
        "thanks": "great team love service happy awesome nice kind".split()}
NEW = "lawyer court claim contract legal notice dispute liability".split()
FILL = "hello my the is a please order today again still help need can you i we it this that for with".split()
SAYS = ["none", "none", "other", "N/A", "none of these", "unknown", "not sure"]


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


def ticket(rng, words=None):
    """A ticket and the queue that it belongs to, or None. With words, a ticket of no queue that is made of them."""
    if words is None:
        if rng.random() < RUN["share"]:
            kind, words = None, NONE[rng.choice(list(NONE))]
        else:
            kind = rng.choice(list(QUEUES))
            words = QUEUES[kind]
    else:
        kind = None
    text = rng.sample(words, rng.choice([1, 2, 2, 3])) + rng.sample(FILL, rng.randint(2, 5))
    if rng.random() < 0.15:
        text.append(rng.choice(QUEUES[rng.choice(list(QUEUES))]))
    rng.shuffle(text)
    return " ".join(text), kind


def teacher(rng, kind):
    """What the teacher answers for a ticket of a kind."""
    if kind is None:
        return rng.choice(SAYS) if rng.random() < 0.85 else rng.choice(list(QUEUES))
    return kind if rng.random() < 0.95 else rng.choice(list(QUEUES))


def untidy(rng, answer, kind):
    """The same answer as a teacher writes it that does not keep to the form."""
    if answer in QUEUES:
        if kind is not None and rng.random() < 0.03:
            second = rng.choice([name for name in QUEUES if name != answer])
            return rng.choice([f"{answer} or {second}", f"not {second}, {answer}", f"{second} or {answer}"])
        if rng.random() < 0.2:
            return rng.choice([answer.capitalize(), answer.upper(), answer + ".", " " + answer, answer + "\n", answer.capitalize() + "."])
    return answer


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"]):
    """The tickets of one seed: those that the student learns from, each with the answer of the teacher and the same
    answer written untidily, those that are served, and those of a kind that was never among the first."""
    rng = random.Random(seed)
    train = []
    for _ in range(RUN["train"]):
        text, kind = ticket(rng)
        answer = teacher(rng, kind)
        train.append((text, kind, answer, untidy(rng, answer, kind)))
    serve = tuple(ticket(rng) for _ in range(RUN["serve"]))
    new = tuple(ticket(rng, NEW)[0] for _ in range(RUN["new"]))
    return tuple(train), serve, new


def tally(module, model, inside, outside, new):
    """Where a student sends the served tickets: how many tickets of a queue go to their queue and how many to the
    label for what could not be placed, where the tickets of no queue go, and how many of a new kind are caught."""
    where = {}
    for text in outside:
        label = module.label_of(model, text)
        where[label] = where.get(label, 0) + 1
    return {"inside right": sum(1 for text, kind in inside if module.label_of(model, text) == kind), "inside to other": sum(1 for text, kind in inside if module.label_of(model, text) == module.OTHER),
            "outside to other": where.get(module.OTHER, 0), "outside goes to": dict(sorted(where.items())), "new to other": sum(1 for text in new if module.label_of(model, text) == module.OTHER)}


def best_a_word(module, model, text):
    """How well the best label explains a ticket: its score for each word of the ticket."""
    return max(module.scores(model, text).values()) / len(text.split())


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"]):
    """The seeded world with the functions of the lesson files: a student that was trained without the rows that
    the teacher could not place, one with them under a label of their own, one with them forced into the largest
    queue, a floor on how well the best label explains a ticket, and the practice variation on untidy answers."""
    from other_class import practice_answer, solution, starter
    train, serve, new = world(seed)
    names = list(QUEUES)
    inside = [(text, kind) for text, kind in serve if kind]
    outside = [text for text, kind in serve if kind is None]
    kept = [(text, answer) for text, kind, answer, untidy in train if answer in QUEUES]
    rows = [(text, solution.placed(answer, names)) for text, kind, answer, untidy in train]
    sizes = {}
    for text, answer in kept:
        sizes[answer] = sizes.get(answer, 0) + 1
    most = max(sizes, key=sizes.get)
    forced = [(text, answer if answer in QUEUES else most) for text, kind, answer, untidy in train]
    shipped = solution.trained(kept)
    out = {"train": len(train), "no queue": sum(1 for text, kind, answer, untidy in train if kind is None), "unplaced": len(train) - len(kept), "unplaced of a queue": sum(1 for text, kind, answer, untidy in train if kind and answer not in QUEUES),
           "queue for no queue": sum(1 for text, kind, answer, untidy in train if kind is None and answer in QUEUES), "wrong queue": sum(1 for text, kind, answer, untidy in train if kind and answer in QUEUES and answer != kind),
           "inside": len(inside), "outside": len(outside), "new": len(new), "most": most, "shipped": tally(solution, shipped, inside, outside, new), "rule": tally(solution, solution.trained(rows), inside, outside, new),
           "forced": tally(solution, solution.trained(forced), inside, outside, new), "floor": {}}
    values = sorted(best_a_word(solution, shipped, text) for text, kind in inside)
    for share in (0.01, 0.02):
        floor = values[int(share * len(values))]
        out["floor"][share] = {"inside sent": sum(1 for text, kind in inside if best_a_word(solution, shipped, text) < floor), "outside caught": sum(1 for text in outside if best_a_word(solution, shipped, text) < floor),
                               "new caught": sum(1 for text in new if best_a_word(solution, shipped, text) < floor),
                               "inside right of the rest": sum(1 for text, kind in inside if best_a_word(solution, shipped, text) >= floor and solution.label_of(shipped, text) == kind)}
    out["untidy"] = sum(1 for text, kind, answer, untidy in train if untidy != answer)
    for name, module in (("practice shipped", starter), ("practice answer", practice_answer)):
        practice_rows = [(text, module.placed(untidy, names)) for text, kind, answer, untidy in train]
        out[name] = {"queue rows under other": sum(1 for (text, kind, answer, untidy), (same, label) in zip(train, practice_rows) if answer in QUEUES and label == module.OTHER),
                     **tally(module, module.trained(practice_rows), inside, outside, new)}
    return out
