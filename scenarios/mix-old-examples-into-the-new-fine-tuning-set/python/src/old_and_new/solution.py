"""Mix old examples into the new fine-tuning set.

Orbit routes tickets with a small model of words: billing or shipping.
It was trained on the tickets of the product that Orbit has had for
years. Then a new product, Go, was launched, and the model was trained
further on a week of Go tickets alone. In those tickets a return is
called a refund parcel, so the word refund stands in complaints about
shipping. The model learned that, and unlearned that refund means
billing: old customers who asked for a refund were sent to shipping.

The rule: mix old examples into the new set. After every two new
tickets comes one old ticket, the old ones taken in turn. The model
then has to read both kinds, and it finds the words that tell the new
product apart.

Run alone: python solution.py
"""
import math

OLD = [
    ("refund my order", 1),
    ("track my parcel", 0),
    ("refund please", 1),
    ("parcel is late", 0),
    ("card charged twice", 1),
    ("where is the parcel", 0),
]
NEW = [
    ("go refund parcel is late", 0),
    ("go invoice is wrong", 1),
    ("go refund not arrived", 0),
    ("go where is my refund", 0),
    ("go invoice missing", 1),
    ("go refund parcel please", 0),
]
ROUNDS = 20
RATE = 0.2
EVERY = 2


def score(weights, text):
    """How much a model of words holds a ticket to be about billing: the
    sum of the weights of its words, and of the weight that every ticket
    has, which is kept under the empty word. Over 0 is billing."""
    total = weights.get("", 0.0)
    for word in text.split():
        total += weights.get(word, 0.0)
    return total


def trained(weights, examples, rounds=ROUNDS, rate=RATE):
    """A copy of the weights after training on the examples, in their
    order, for a number of rounds. After each example the weight of each
    of its words moves by the rate times how far the model was off."""
    weights = dict(weights)
    for _ in range(rounds):
        for text, label in examples:
            off = label - 1 / (1 + math.exp(-score(weights, text)))
            for word in [""] + text.split():
                weights[word] = weights.get(word, 0.0) + rate * off
    return weights


def misread(weights, examples):
    """The tickets that the model puts on the wrong side."""
    texts = []
    for text, label in examples:
        if (score(weights, text) > 0) != (label == 1):
            texts.append(text)
    return texts


def mixed(new, old, every=EVERY):
    """The new examples, with one old example after every so many of
    them. The old ones are taken in turn, from the first."""
    examples = []
    for place, example in enumerate(new, start=1):
        examples.append(example)
        if place % every == 0:
            examples.append(old[(place // every - 1) % len(old)])
    return examples


def row(name, weights):
    """One line of the table: how many tickets of each kind a model reads
    rightly, and the weight that it gives the word refund."""
    old = len(OLD) - len(misread(weights, OLD))
    new = len(NEW) - len(misread(weights, NEW))
    return (f"{name:<28}{old:>4} of {len(OLD)}{new:>7} of {len(NEW)}"
            f"{weights.get('refund', 0.0):>+18.2f}")


if __name__ == "__main__":
    before = trained({}, OLD)
    alone = trained(before, NEW)
    both = trained(before, mixed(NEW, OLD))
    print(f"{len(OLD)} old tickets and {len(NEW)} new ones; "
          "a model of words is trained on the old, and then on the new")
    print()
    print(f"{'':<28}{'old right':>9}{'new right':>12}{'weight of refund':>18}")
    print(row("trained on the old tickets", before))
    print(row("as shipped, the new alone", alone))
    print(row("with the rule, mixed", both))
    print()
    print(f"as shipped the model misreads: {', '.join(misread(alone, OLD))}")
    print(f"with the rule a round has {len(mixed(NEW, OLD))} examples, not {len(NEW)}: "
          f"an old ticket after every {EVERY} new ones")

    assert before == trained({}, OLD), "the first model is as it was"
    assert misread(before, OLD) == [], "the old model reads its own tickets"
    assert misread(alone, OLD) == ["refund my order", "refund please"], "what is forgotten"
    assert misread(alone, NEW) == [] and misread(both, OLD + NEW) == [], "the rule reads both"
    assert mixed(["a", "b", "c", "d"], ["x", "y"]) == ["a", "b", "x", "c", "d", "y"], "in turn"
    assert before["refund"] > 0 > alone["refund"], "the word changed sides"
    print("OK")
