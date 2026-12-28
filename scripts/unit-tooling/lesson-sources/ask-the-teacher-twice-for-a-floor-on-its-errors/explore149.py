"""A seeded world for lesson 149: a teacher that is asked twice for every ticket."""
import random

LABELS = ["billing", "refund", "access", "bug"]
MIX = [0.40, 0.15, 0.25, 0.20]
OTHER = {"billing": "refund", "refund": "billing", "access": "bug", "bug": "access"}


def pick(rng, shares):
    draw = rng.random()
    total = 0.0
    for place, share in enumerate(shares):
        total += share
        if draw < total:
            return place
    return len(shares) - 1


def world(seed, tickets, sure, torn, habit, refund_habit=None):
    """Every ticket: its true label, and the chance that one asking of the teacher gives each label."""
    rng = random.Random(seed)
    out = []
    for _ in range(tickets):
        true = LABELS[pick(rng, MIX)]
        shares = [sure, torn, habit]
        if refund_habit is not None and true == "refund":
            shares = [1 - refund_habit[0] - refund_habit[1], refund_habit[0], refund_habit[1]]
        kind = pick(rng, shares)
        if kind == 0:
            chances = {label: 0.02 / 3 for label in LABELS}
            chances[true] = 0.98
        elif kind == 1:
            right = 0.5 + 0.4 * rng.random()
            chances = {true: right, OTHER[true]: 1 - right}
        else:
            chances = {true: 0.03, OTHER[true]: 0.97}
        out.append((true, kind, chances))
    return out


def ask(rng, chances):
    draw = rng.random()
    total = 0.0
    last = None
    for label in LABELS:
        if label in chances:
            total += chances[label]
            last = label
            if draw < total:
                return label
    return last


def run(seed, tickets, sure, torn, habit, askings=2, refund_habit=None):
    tickets_ = world(seed, tickets, sure, torn, habit, refund_habit)
    rng = random.Random(seed + 1)
    answers = [[ask(rng, chances) for _ in range(askings)] for true, kind, chances in tickets_]
    return tickets_, answers


def report(name, seed, tickets, sure, torn, habit, refund_habit=None):
    world_, answers = run(seed, tickets, sure, torn, habit, 9, refund_habit)
    n = len(world_)
    differ = sum(1 for a in answers if a[0] != a[1])
    wrong_first = sum(1 for (true, kind, ch), a in zip(world_, answers) if a[0] != true)
    wrong_second = sum(1 for (true, kind, ch), a in zip(world_, answers) if a[1] != true)
    same_wrong = sum(1 for (true, kind, ch), a in zip(world_, answers) if a[0] == a[1] and a[0] != true)
    same = n - differ
    differ_wrong_labels = sum((a[0] != true) + (a[1] != true) for (true, kind, ch), a in zip(world_, answers) if a[0] != a[1])
    print(f"== {name}: {n} tickets; kinds {[sum(1 for t in world_ if t[1] == k) for k in range(3)]}")
    print(f"   differ {differ} ({differ / n:.1%}); same twice {same} ({same / n:.1%}) = what shipped calls right")
    print(f"   floor: at least {differ} of {2 * n} labels wrong: {differ / (2 * n):.2%}")
    print(f"   truth: first asking wrong {wrong_first} ({wrong_first / n:.2%}), second {wrong_second} ({wrong_second / n:.2%}); both together {wrong_first + wrong_second} ({(wrong_first + wrong_second) / (2 * n):.2%})")
    print(f"   of the {same} with the same label twice, {same_wrong} have a wrong one ({same_wrong / same:.2%}); of the {2 * differ} labels that differ, {differ_wrong_labels} are wrong")
    for k in (2, 3, 5, 9):
        floor = 0
        for a in answers:
            part = a[:k]
            floor += k - max(part.count(x) for x in part)
        wrong_k = sum(sum(1 for x in a[:k] if x != true) for (true, kind, ch), a in zip(world_, answers))
        print(f"   {k} askings: at least {floor} of {k * n} labels wrong ({floor / (k * n):.2%}); truth {wrong_k / (k * n):.2%}")
    return world_, answers


if __name__ == "__main__":
    report("main", 14901, 6000, 0.80, 0.12, 0.08)
    report("refunds by habit", 14901, 6000, 0.86, 0.10, 0.04, refund_habit=(0.15, 0.45))
    report("chance only", 14901, 6000, 0.80, 0.20, 0.0)
    report("habit only", 14901, 6000, 0.87, 0.0, 0.13)
    report("other seed", 14902, 6000, 0.80, 0.12, 0.08)
