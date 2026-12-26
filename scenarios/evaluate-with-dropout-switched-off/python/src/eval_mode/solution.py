"""Worked example: evaluate with dropout switched off.

Orbit validates every checkpoint of a fine-tune and keeps the best one.
The validation script scored one checkpoint three times and got 7, 8,
and 6 of 10 examples right. After export the same checkpoint got 9. The
script never switched the model to evaluation mode, so dropout was still
on: in every pass it switched off half of the inputs of the last layer,
at random. This file switches the model to evaluation mode before it
scores it, and shows what dropout does in each mode.

Input: a model (the six weights of its last layer, its dropout rate, and
its mode) and ten examples, inline.
Output: the score of one example in training mode, the right answers of
five validation runs, and the score of that example in evaluation mode.
Run alone: python solution.py
"""
import random

# The last layer of the classifier: six weights. In training mode,
# dropout switches off each of its inputs with a chance of one half.
MODEL = {"weights": [-1.3, 0.8, 0.8, -1.0, 0.9, -1.0], "rate": 0.5, "training": True}

# (the six inputs of the last layer for one example, its label: 1 or 0)
EXAMPLES = [
    ([0.6, 0.6, 0.4, 1.1, 0.2, 0.2], 0),
    ([0.0, 1.4, 0.7, 0.9, 0.9, 0.9], 1),
    ([0.3, 0.8, 0.4, 0.7, 0.7, 1.1], 0),
    ([0.5, 1.2, 1.7, 0.1, 1.0, 0.4], 1),
    ([0.3, 0.0, 0.8, 0.6, 0.4, 0.5], 0),
    ([0.0, 0.9, 1.3, 0.7, 0.9, 0.2], 1),
    ([0.9, 0.2, 1.0, 0.8, 0.0, 1.0], 0),
    ([0.7, 0.8, 1.1, 0.9, 1.1, 0.3], 1),
    ([0.9, 0.1, 0.2, 0.5, 0.8, 0.8], 0),
    ([1.3, 0.7, 1.5, 1.0, 0.9, 0.2], 1),
]


def dropout(values, rate, rng):
    """Switch each value off with a chance of `rate`, and divide the
    values that stay by 1 - rate. On average the sum is then what it was
    without dropout, so the layer sees inputs of the usual size."""
    out = []
    for value in values:
        if rng.random() < rate:
            out.append(0.0)
        else:
            out.append(value / (1 - rate))
    return out


def forward(model, inputs, rng):
    """The score of one example. In training mode dropout is applied to
    the inputs first. In evaluation mode they are used as they are, and
    no random number is drawn."""
    values = inputs
    if model["training"]:
        values = dropout(inputs, model["rate"], rng)
    score = 0.0
    for weight, value in zip(model["weights"], values):
        score += weight * value
    return score


def count_right(model, examples, rng):
    """How many examples the model gets right. A score above zero is the
    answer 1, and any other score is the answer 0."""
    right = 0
    for inputs, label in examples:
        answer = 1 if forward(model, inputs, rng) > 0 else 0
        if answer == label:
            right += 1
    return right


def validate_shipped(model, examples, seed):
    """What shipped: the model is scored in the mode it is in. During a
    fine-tune that is training mode, so dropout is on."""
    return count_right(model, examples, random.Random(seed))


def validate(model, examples):
    """Switch the model to evaluation mode, and score it. Nothing is
    random now, so there is no generator to hand over. The model stays
    in evaluation mode: to switch it back is the practice variation."""
    model["training"] = False
    return count_right(model, examples, None)


if __name__ == "__main__":
    print(f"{len(EXAMPLES)} examples, {len(MODEL['weights'])} inputs each; in training mode, dropout switches off {MODEL['rate']:.0%} of the inputs")

    one = EXAMPLES[5][0]
    rng = random.Random(1)
    scores = ""
    for _ in range(5):
        scores += f"{forward(MODEL, one, rng):+.2f} "
    total = 0.0
    for _ in range(10000):
        total += forward(MODEL, one, rng)
    mean = total / 10000
    print("\nthe score of the sixth example")
    print(f"in training mode, five times: {scores.rstrip()}")
    print(f"in training mode, the mean of 10,000 scores: {mean:+.2f}")

    noisy = []
    steady = []
    print(f"\n{'validation':<12}{'mode':<12}right")
    for seed in [1, 2, 3]:
        noisy.append(validate_shipped(MODEL, EXAMPLES, seed))
        print(f"{'run ' + str(seed):<12}{'training':<12}{noisy[-1]} of {len(EXAMPLES)}")
    for run in [4, 5]:
        steady.append(validate(MODEL, EXAMPLES))
        print(f"{'run ' + str(run):<12}{'evaluation':<12}{steady[-1]} of {len(EXAMPLES)}")

    exact = forward(MODEL, one, None)
    print(f"\nthe score of the sixth example in evaluation mode: {exact:+.2f}, every time")
    print(f"after validation the model is in training mode: {MODEL['training']}")

    assert noisy == [7, 8, 6], "three runs of one checkpoint in training mode, and three results"
    assert steady == [9, 9], "in evaluation mode one checkpoint has one result"
    assert abs(mean - exact) < 0.05, "on average dropout leaves the score where it is: that is what the division is for"
    assert MODEL["training"] is False, "validate leaves the model in evaluation mode"
    print("\nOK")
