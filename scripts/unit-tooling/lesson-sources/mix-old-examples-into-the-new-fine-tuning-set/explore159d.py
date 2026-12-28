import math
OLD = [("refund my order", 1), ("track my parcel", 0), ("refund please", 1), ("parcel is late", 0), ("card charged twice", 1), ("where is the parcel", 0)]
NEW = [("go refund parcel is late", 0), ("go invoice is wrong", 1), ("go refund not arrived", 0), ("go where is my refund", 0), ("go invoice missing", 1), ("go refund parcel please", 0)]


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
    return sum((score(weights, text) > 0) == (label == 1) for text, label in examples)


def mixed(new, old, every):
    out = []
    for place, example in enumerate(new):
        out.append(example)
        if (place + 1) % every == 0:
            out.append(old[(place // every) % len(old)])
    return out


for rounds in (5, 10, 20, 30):
    for rate in (0.1, 0.2, 0.5):
        base = train({}, OLD, rounds, rate)
        alone = train(dict(base), NEW, rounds, rate)
        both = train(dict(base), mixed(NEW, OLD, 1), rounds, rate)
        two = train(dict(base), mixed(NEW, OLD, 2), rounds, rate)
        three = train(dict(base), mixed(NEW, OLD, 3), rounds, rate)
        print(rounds, rate, "base", right(base, OLD), right(base, NEW), "| alone", right(alone, OLD), right(alone, NEW), "| every 1:", right(both, OLD), right(both, NEW), "| every 2:", right(two, OLD), right(two, NEW), "| every 3:", right(three, OLD), right(three, NEW),
              "| refund", round(base.get("refund", 0), 2), round(alone.get("refund", 0), 2), round(both.get("refund", 0), 2), "| old scores alone", [round(score(alone, t), 2) for t, l in OLD if l == 1])
