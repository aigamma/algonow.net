"""Worked example: give each layer its own learning rate, and read the
number of the layer from its name as a whole number.

Orbit fine tunes a model of twelve layers. The layers near the input
hold general features, so they get a lower learning rate than the
layers near the output: each layer trains at 0.8 times the rate of the
layer above it. The script that shipped read the number of a layer from
one character of its name. That was right for a model of six layers.
In this one, layers 10 and 11 were read as layer 1, and the two layers
that should train fastest trained at about a tenth of their rate.

Input: the names of fourteen parameters, the base rate, and the decay
from a layer to the one below. All inline.
Output: each parameter with its rate as shipped and by the rule, in
millionths, from the output down to the input.
Run alone: python solution.py
"""

NAMES = ["embeddings.word.weight"]
for number in range(12):
    NAMES.append(f"encoder.layer.{number}.output.weight")
NAMES.append("classifier.weight")

LAYERS = 12         # the layers of the encoder, numbered from 0
BASE = 100.0        # the rate of the classifier, in millionths
DECAY = 0.8         # the rate of a layer, as a share of the rate of the layer above it


def depth_by_character(name):
    """What shipped: the number of the layer is the character at place 14
    of the name, which is right as long as that number has one digit."""
    if name.startswith("embeddings"):
        return 0
    if name.startswith("encoder.layer."):
        return int(name[14]) + 1
    return LAYERS + 1


def depth_of(name):
    """How far a parameter is from the input: 0 for the embeddings, the
    number of its layer plus 1 for a layer of the encoder, and one more
    than the last layer for the classifier. The number is the third part
    of the name, read as a whole number."""
    parts = name.split(".")
    if parts[0] == "embeddings":
        return 0
    if name.startswith("encoder.layer."):
        return int(parts[2]) + 1
    if parts[0] == "classifier":
        return LAYERS + 1
    raise ValueError(f"no rate is known for a parameter named {name}")


def rate(depth):
    """The learning rate at a depth: the base rate at the top, and DECAY
    times less for every step down from there."""
    return BASE * DECAY ** (LAYERS + 1 - depth)


if __name__ == "__main__":
    print(f"{len(NAMES)} parameters, a base rate of {BASE:.0f} millionths,",
          f"and {DECAY} from each layer to the one below\n")
    print(f"{'name':<32}{'as shipped':<12}by the rule")
    wrong = []
    for name in reversed(NAMES):
        shipped, ruled = rate(depth_by_character(name)), rate(depth_of(name))
        print(f"{name:<32}{shipped:<12.2f}{ruled:.2f}")
        if shipped != ruled:
            wrong.append(name.split(".")[2])

    print(f"\nas shipped: layers {' and '.join(reversed(wrong))} train at the rate of layer 1")
    print("by the rule: every layer has a higher rate than the layer below it")

    rates = []
    for name in NAMES:
        rates.append(rate(depth_of(name)))
    for lower, higher in zip(rates, rates[1:]):
        assert abs(lower - higher * DECAY) < 1e-9, "each rate is DECAY times the rate above it"
    assert rates[-1] == BASE, "the classifier trains at the base rate"
    assert depth_of(NAMES[11]) == 11, "by the rule, layer 10 is read as ten"
    assert depth_by_character(NAMES[11]) == 2, "as shipped, layer 10 is read as one"
    assert wrong == ["11", "10"], "the two layers with two digits are the ones that shipped wrong"
    print("\nOK")
