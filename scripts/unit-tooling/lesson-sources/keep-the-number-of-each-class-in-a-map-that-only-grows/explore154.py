"""A seeded world for lesson 154: the number of a class, built again from the data every week or kept in a map
that only grows."""
import random

NAMES = ["account", "billing", "bug", "cancel", "delivery", "export", "invoice", "login", "outage", "pricing", "refund", "shipping", "upgrade", "warranty"]

def history(rng, weeks=10, start=4, per_week=200):
    """The tickets of some weeks: each a true class name. A few classes are there from the start, and now and then
    a new one appears."""
    order = NAMES[:]
    rng.shuffle(order)
    known = order[:start]
    waiting = order[start:]
    out = []
    for week in range(weeks):
        if week > 0 and waiting and rng.random() < 0.45:
            known.append(waiting.pop(0))
        weights = [1 + 3 * rng.random() for _ in known]
        out.append([rng.choices(known, weights)[0] for _ in range(per_week)])
    return out

def shipped(weeks):
    """Each week is encoded with the map of its own data, and the numbers are appended to the store."""
    store = []
    for labels in weeks:
        classes = sorted(set(labels))
        for label in labels:
            store.append(classes.index(label))
    return store, sorted(set(weeks[-1]))

def rule(weeks):
    number_of = {}
    store = []
    for labels in weeks:
        for label in labels:
            if label not in number_of:
                number_of[label] = len(number_of)
            store.append(number_of[label])
    names = [None] * len(number_of)
    for label, number in number_of.items():
        names[number] = label
    return store, names

def run(seed, histories=200):
    rng = random.Random(seed)
    wrong_total = examples = hit = 0
    worst = 0
    shares = []
    for _ in range(histories):
        weeks = history(rng)
        truth = [label for labels in weeks for label in labels]
        store, names = shipped(weeks)
        wrong = sum(1 for number, label in zip(store, truth) if number >= len(names) or names[number] != label)
        store2, names2 = rule(weeks)
        wrong2 = sum(1 for number, label in zip(store2, truth) if names2[number] != label)
        assert wrong2 == 0
        wrong_total += wrong
        examples += len(truth)
        hit += wrong > 0
        shares.append(wrong / len(truth))
    shares.sort()
    print(f"seed {seed}: {histories} histories, {examples} examples; as shipped {wrong_total} read as another class ({wrong_total / examples:.1%}); "
          f"histories with any {hit}; median share {shares[len(shares) // 2]:.1%}, worst {shares[-1]:.1%}; none with the rule")

run(15401)
run(15402)
# one history in detail
rng = random.Random(15401)
weeks = history(rng)
seen = []
for week, labels in enumerate(weeks, start=1):
    new = [c for c in sorted(set(labels)) if c not in seen]
    seen += new
    print(week, sorted(set(labels)), 'new:', new)
