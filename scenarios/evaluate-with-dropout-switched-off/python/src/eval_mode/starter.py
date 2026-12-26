"""Practice: change one behavior of the worked example.

The worked example switches the model to evaluation mode for a
validation, and leaves it there. In a fine-tune a validation runs
between training steps. So every step after the first validation then
runs without dropout, and the regularization that the recipe asked for
is gone without a word. Change validate so that after it the model is in
the mode it was in before, whatever happens in between.

Hint: keep the mode in a name before you change it. Then try and
finally: the lines under finally run when the lines under try end, with
a result or with an error.

Expected: 9 of 10 right, and all six steps of the small loop at the
bottom run in training mode.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


def validate(model, examples):
    """Your change goes here. As shipped the model is switched to
    evaluation mode, and it stays there."""
    model["training"] = False
    return count_right(model, examples, None)


if __name__ == "__main__":
    model = {"weights": MODEL["weights"], "rate": MODEL["rate"], "training": True}
    got = validate(model, EXAMPLES)
    if got != 9:
        print(f"NOT OK: a validation runs in evaluation mode, where 9 of the 10 examples are right; got {got!r}")
        sys.exit(1)
    if model["training"] is not True:
        print(f"NOT OK: a model that was in training mode is in training mode again after a validation; got {model['training']!r}")
        sys.exit(1)
    model["training"] = False
    validate(model, EXAMPLES)
    if model["training"] is not False:
        print(f"NOT OK: a model that was in evaluation mode stays there: the mode is put back, and not set; got {model['training']!r}")
        sys.exit(1)
    model["training"] = True
    try:
        validate(model, [(None, 1)])
    except TypeError:
        pass
    if model["training"] is not True:
        print(f"NOT OK: an example without inputs raises an error, and the mode is put back all the same; got {model['training']!r}")
        sys.exit(1)

    steps = 6
    print(f"a fine-tune of {steps} steps, with a validation after the third")
    print(f"\n{'step':<6}mode of the model")
    with_dropout = 0
    for step in range(1, steps + 1):
        mode = "evaluation"
        if model["training"]:
            mode = "training"
            with_dropout += 1
        print(f"{step:<6}{mode}")
        if step == 3:
            print(f"{'':<6}validation: {validate(model, EXAMPLES)} of {len(EXAMPLES)} right")
    print(f"\nsteps with dropout on: {with_dropout} of {steps}")
    print("\nOK")
