"""Lesson 159, before anything is written: a tiny model of words is trained on old tickets, then on new ones alone
or on new ones with old ones mixed in. Does it forget, on the small example and in a made-up world?"""
import math, random

OLD = [("refund my card", 1), ("track my parcel", 0), ("refund the charge", 1), ("parcel is late", 0), ("card charged twice", 1), ("where is the parcel", 0)]
NEW = [("go refund parcel is late", 0), ("go invoice is wrong", 1), ("go refund not arrived", 0), ("go where is my refund", 0), ("go refund invoice missing", 1), ("go refund parcel lost", 0)]


def score(weights, text):
    total = weights.get("", 0.0)
    for word in text.split():
        total += weights.get(word, 0.0)
    return total


def train(weights, examples, rounds=20, rate=0.5):
    for _ in range(rounds):
        for text, label in examples:
            error = label - 1 / (1 + math.exp(-score(weights, text)))
            weights[""] = weights.get("", 0.0) + rate * error
            for word in text.split():
                weights[word] = weights.get(word, 0.0) + rate * error
    return weights


def right(weights, examples):
    count = 0
    for text, label in examples:
        count += (score(weights, text) > 0) == (label == 1)
    return count


def mixed(new, old, every):
    out = []
    for place, example in enumerate(new):
        out.append(example)
        if (place + 1) % every == 0:
            out.append(old[(place // every) % len(old)])
    return out


for rounds in (5, 10, 20, 40):
    for rate in (0.1, 0.3, 0.5):
        base = train({}, OLD, rounds, rate)
        alone = train(dict(base), NEW, rounds, rate)
        both = train(dict(base), mixed(NEW, OLD, 1), rounds, rate)
        two = train(dict(base), mixed(NEW, OLD, 2), rounds, rate)
        print(rounds, rate, "base old", right(base, OLD), "new", right(base, NEW), "| alone old", right(alone, OLD), "new", right(alone, NEW), "| every 1 old", right(both, OLD), "new", right(both, NEW), "| every 2 old", right(two, OLD), "new", right(two, NEW))
base = train({}, OLD)
alone = train(dict(base), NEW)
both = train(dict(base), mixed(NEW, OLD, 1))
for name, w in (("base", base), ("alone", alone), ("mixed", both)):
    print(name, {k: round(v, 2) for k, v in sorted(w.items())})
    print("   old:", [(text, round(score(w, text), 2)) for text, label in OLD])
