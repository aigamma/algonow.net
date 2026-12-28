"""A made-up world for lesson 159: old tickets, and tickets of a new product in which an old word means another thing."""
import math, random, statistics

FILL = "my the is a please hello thanks order account today again still help need".split()
OLD_BILLING = "refund charge charged payment card bill".split()
OLD_SHIPPING = "parcel track late delivery courier address".split()
NEW_BILLING = "invoice vat receipt".split()


def old_ticket(rng):
    label = rng.random() < 0.5
    cues = rng.sample(OLD_BILLING if label else OLD_SHIPPING, rng.choice([1, 1, 2]))
    words = cues + rng.sample(FILL, rng.randint(1, 3))
    rng.shuffle(words)
    return " ".join(words), int(label)


def new_ticket(rng):
    # The new product: every ticket names it, a return is called a refund parcel, and billing is about invoices.
    label = rng.random() < 0.3
    words = ["go"] + rng.sample(FILL, rng.randint(1, 3))
    if label:
        words += rng.sample(NEW_BILLING, rng.choice([1, 2]))
        if rng.random() < 0.3:
            words.append("refund")
    else:
        words += rng.sample(OLD_SHIPPING, 1)
        if rng.random() < 0.8:
            words.append("refund")
    rng.shuffle(words)
    return " ".join(words), int(label)


def score(weights, text):
    total = weights.get("", 0.0)
    for word in text.split():
        total += weights.get(word, 0.0)
    return total


def train(weights, examples, rounds, rate):
    for _ in range(rounds):
        for text, label in examples:
            error = label - 1 / (1 + math.exp(-score(weights, text)))
            weights[""] = weights.get("", 0.0) + rate * error
            for word in text.split():
                weights[word] = weights.get(word, 0.0) + rate * error
    return weights


def right(weights, examples):
    return sum((score(weights, text) > 0) == (label == 1) for text, label in examples) / len(examples)


def mixed(new, old, every):
    out = []
    for place, example in enumerate(new):
        out.append(example)
        if (place + 1) % every == 0:
            out.append(old[(place // every) % len(old)])
    return out


def run(seed, worlds=200, n_old=200, n_new=100, rounds=5, rate=0.1):
    rng = random.Random(seed)
    rows = {}
    for _ in range(worlds):
        old = [old_ticket(rng) for _ in range(n_old)]
        new = [new_ticket(rng) for _ in range(n_new)]
        old_test = [old_ticket(rng) for _ in range(200)]
        new_test = [new_ticket(rng) for _ in range(200)]
        base = train({}, old, rounds, rate)
        ways = {"base": base, "new alone": train(dict(base), new, rounds, rate), "new alone, a tenth of the rate": train(dict(base), new, rounds, rate / 10)}
        for every in (1, 2, 4, 10):
            ways[f"one old after every {every}"] = train(dict(base), mixed(new, old, every), rounds, rate)
        ways["all old and new, from nothing"] = train({}, old + new, rounds, rate)
        for name, weights in ways.items():
            row = rows.setdefault(name, [[], [], []])
            row[0].append(right(weights, old_test)); row[1].append(right(weights, new_test)); row[2].append(weights.get("refund", 0.0))
    print("seed", seed, "rounds", rounds, "rate", rate, "n_new", n_new)
    for name, (a, b, w) in rows.items():
        print(f"  {name:<34} old {statistics.fmean(a):.4f} (least {min(a):.3f})  new {statistics.fmean(b):.4f}  weight of refund {statistics.fmean(w):+.2f}")


run(15901)
run(15901, rounds=10, rate=0.2)
run(15902)
