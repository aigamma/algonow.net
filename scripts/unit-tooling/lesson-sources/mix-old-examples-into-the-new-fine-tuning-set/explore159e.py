import math

OLD = [("refund my order", 1), ("track my parcel", 0), ("refund please", 1), ("parcel is late", 0), ("card charged twice", 1), ("where is the parcel", 0)]
NEW = [("go refund parcel is late", 0), ("go invoice is wrong", 1), ("go refund not arrived", 0), ("go where is my refund", 0), ("go invoice missing", 1), ("go refund parcel please", 0)]
MORE = [("payment is late", 1), ("courier not arrived", 0), ("charge is wrong", 1), ("parcel missing", 0), ("where is my receipt", 1), ("track the courier", 0)]
ROUNDS, RATE, EVERY = 20, 0.2, 2


def score(weights, text):
    total = weights.get("", 0.0)
    for word in text.split():
        total += weights.get(word, 0.0)
    return total


def trained(weights, examples, rounds=ROUNDS, rate=RATE):
    weights = dict(weights)
    for _ in range(rounds):
        for text, label in examples:
            off = label - 1 / (1 + math.exp(-score(weights, text)))
            for word in [""] + text.split():
                weights[word] = weights.get(word, 0.0) + rate * off
    return weights


def misread(weights, examples):
    texts = []
    for text, label in examples:
        if (score(weights, text) > 0) != (label == 1):
            texts.append(text)
    return texts


def mixed(new, old, every=EVERY, start=0):
    examples = []
    for place, example in enumerate(new, start=1):
        examples.append(example)
        if place % every == 0:
            examples.append(old[(start + place // every - 1) % len(old)])
    return examples


def tuned(weights, new, old, rounds=ROUNDS, rate=RATE, every=EVERY, rotate=True):
    step = len(new) // every
    for number in range(rounds):
        weights = trained(weights, mixed(new, old, every, number * step if rotate else 0), 1, rate)
    return weights


base = trained({}, OLD)
alone = trained(base, NEW)
both = trained(base, mixed(NEW, OLD))
for name, w in (("base", base), ("alone", alone), ("mixed", both)):
    print(f"{name:<6} old wrong {misread(w, OLD)} new wrong {misread(w, NEW)} refund {w.get('refund', 0):+.4f} scores old {[round(score(w, t), 3) for t, l in OLD]} new {[round(score(w, t), 3) for t, l in NEW]}")
print([e[0] for e in mixed(NEW, OLD)])
for every in (1, 2, 3, 6):
    w = trained(base, mixed(NEW, OLD, every))
    print("every", every, len(mixed(NEW, OLD, every)), "old wrong", misread(w, OLD), "new wrong", misread(w, NEW), "refund", round(w.get("refund", 0), 4), "least |score|", round(min(abs(score(w, t)) for t, l in OLD + NEW), 3))
# the practice variation: twelve old tickets
OLD12 = OLD + MORE
base12 = trained({}, OLD12)
print("base12 old wrong", misread(base12, OLD12), "new wrong", misread(base12, NEW))
alone12 = trained(base12, NEW)
print("alone12 old wrong", misread(alone12, OLD12), "new wrong", misread(alone12, NEW))
for rotate in (False, True):
    w = tuned(base12, NEW, OLD12, rotate=rotate)
    print("rotate", rotate, "old wrong", misread(w, OLD12), "new wrong", misread(w, NEW), "scores", [round(score(w, t), 2) for t, l in OLD12])
