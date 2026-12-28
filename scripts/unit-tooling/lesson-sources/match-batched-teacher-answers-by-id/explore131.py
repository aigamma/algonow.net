"""Measure the rule in a seeded world before the lesson is written. Run from proto131."""
import pathlib, random, sys
root = pathlib.Path('repo/scenarios/match-batched-teacher-answers-by-id/python').resolve()
sys.path.insert(0, str(root / 'src'))
from by_id import solution

WORDS = ("refund", "invoice", "card", "login", "password", "seat", "plan", "export", "charge", "team", "key", "report")
RATES = {"skip": 0.008, "garble": 0.01, "dup": 0.02, "swap": 0.005, "preface": 0.04, "closing": 0.03}

def make(seed=13101, count=2000):
    rng = random.Random(seed)
    tickets, says = [], {}
    for place in range(count):
        name = f"k{place + 1:04d}"
        tickets.append((name, " ".join(WORDS[int(rng.random() * len(WORDS))] for _ in range(6 + int(rng.random() * 5)))))
        says[name] = solution.LABELS[int(rng.random() * 4)]
    return tickets, says

def seeded_teacher(world):
    def teacher(batch, call, with_ids):
        rng, rates, says = world["rng"], world["rates"], world["says"]
        world["calls"] += 1
        world["sent"] += len(solution.prompt(batch).split())
        said = []
        for name, text in batch:
            skip, garble = rng.random() < rates["skip"], rng.random() < rates["garble"]
            if skip:
                world["skips"] += 1
                continue
            said.append([name, says[name] + (" issue" if garble else "")])
        dup, other, swap, preface, closing, where = rng.random() < rates["dup"], rng.random() < 0.5, rng.random() < rates["swap"], rng.random() < rates["preface"], rng.random() < rates["closing"], rng.random()
        if swap and len(said) > 1:
            at = int(where * (len(said) - 1))
            said[at][1], said[at + 1][1] = said[at + 1][1], said[at][1]
            if said[at][1] != said[at + 1][1]:
                world["swapped"] += 2
        if dup and said:
            at = int(where * len(said))
            label = said[at][1]
            if other:
                label = solution.LABELS[(solution.LABELS.index(label.split()[0]) + 1) % 4]
            said.insert(at + 1, [said[at][0], label])
        lines = [f"{name}: {label}" if with_ids else label for name, label in said]
        if preface:
            lines = ["Here are the labels:"] + lines
        if closing:
            lines = lines + ["Let me know if you need anything else."]
        world["received"] += sum(len(line.split()) for line in lines)
        return lines
    return teacher

def by_count(tickets):
    """Position, with a check of the count: a reply whose number of lines is not the number of tickets is refused, and
    the whole call is asked again, at most ROUNDS times."""
    labels, counts = {}, {"calls": 0, "asked": 0, "refused": 0}
    waiting = solution.batches(list(tickets), solution.SIZE)
    for _ in range(solution.ROUNDS):
        again = []
        for batch in waiting:
            lines = solution.teacher(batch, counts["calls"], False)
            counts["calls"] += 1
            counts["asked"] += len(batch)
            if len(lines) != len(batch):
                counts["refused"] += 1
                again.append(batch)
                continue
            for (name, text), line in zip(batch, lines):
                labels[name] = line
        waiting = again
        if not waiting:
            break
    return labels, counts, [ticket for batch in waiting for ticket in batch]

def measure(how, size=10, seed=13101, **rates):
    tickets, says = make(seed)
    world = {"rng": random.Random(seed + 1), "rates": {**RATES, **rates}, "says": says, "calls": 0, "sent": 0, "received": 0, "skips": 0, "swapped": 0}
    keep = solution.teacher, solution.SIZE, solution.SAYS
    solution.teacher, solution.SIZE, solution.SAYS = seeded_teacher(world), size, says
    try:
        if how == "shipped":
            labels, calls = solution.as_shipped(tickets)
            left = [t for t in tickets if t[0] not in labels]
            asked = len(tickets)
        elif how == "count":
            labels, counts, left = by_count(tickets)
            asked = counts["asked"]
        else:
            labels, counts, left = solution.by_the_rule(tickets)
            asked = counts["asked"]
    finally:
        solution.teacher, solution.SIZE, solution.SAYS = keep
    not_label = sum(1 for label in labels.values() if label not in solution.LABELS)
    wrong = sum(1 for name, label in labels.items() if label != says[name])
    return {"calls": world["calls"], "labels": len(labels), "none": len(tickets) - len(labels), "left": len(left), "wrong": wrong, "no label": not_label, "asked again": asked - len(tickets), "words sent": world["sent"], "words received": world["received"],
            "skips": world["skips"], "swapped": world["swapped"]}

if __name__ == "__main__":
    for how in ("shipped", "count", "rule"):
        print(how, measure(how))
    print("one a call, by position", measure("shipped", size=1))
    print("one a call, by id", measure("rule", size=1))
    print("--- sizes, by id")
    for size in (5, 20, 50):
        print(size, "shipped", measure("shipped", size=size))
        print(size, "rule", measure("rule", size=size))
    print("--- no faults")
    zero = {key: 0.0 for key in RATES}
    for how in ("shipped", "count", "rule"):
        print(how, measure(how, **zero))
    print("--- only skips")
    only = {**zero, "skip": 0.008}
    for how in ("shipped", "count", "rule"):
        print(how, measure(how, **only))
    print("--- only swaps")
    only = {**zero, "swap": 0.05}
    for how in ("shipped", "count", "rule"):
        print(how, measure(how, **only))
    print("--- other seeds")
    for seed in (13102, 13103):
        for how in ("shipped", "count", "rule"):
            print(seed, how, measure(how, seed=seed))
