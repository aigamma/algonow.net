"""Practice: change one behavior of the worked example.

Micro-batches are often packed by a token budget, so they do not all hold the
same number of examples. Counting micro-batches then builds updates from very
different numbers of examples. Change train_epoch so that its fourth argument
counts examples: update as soon as at least that many examples are waiting,
and on the last micro-batch update with whatever is left.

Hint: the loop already counts the waiting examples in `seen`. Replace the test
on the step number with a test on `seen`, and keep the test for the last
micro-batch.

Expected: on the ragged micro-batches below with a target of 4, there are two
updates, built from 5 and 5 examples, and the weight goes from 0.0000 to
1.7400 and then to 2.5182. Run alone: python starter.py   (it prints NOT OK
until the change is made)
"""
import sys

LEARNING_RATE = 0.15

# The worked example's ten examples in the same order, packed the way a token
# budget packs them: micro-batches of 3, 2, 1, 2, and 2 examples.
RAGGED = [
    [(1, 3), (2, 6), (1, 2)],
    [(3, 9), (2, 7)],
    [(1, 4)],
    [(2, 5), (3, 10)],
    [(1, 3), (2, 6)],
]
MIN_EXAMPLES = 4          # update as soon as at least this many examples are waiting


def gradient_sum(weight, batch):
    """The sum of each example's gradient for the model prediction = weight * x
    with squared error: (prediction - y) * x."""
    total = 0.0
    for x, y in batch:
        total += (weight * x - y) * x
    return total


def train_epoch(weight, batches, learning_rate, accumulate):
    """One pass over the micro-batches. Your change goes here: update when at
    least `accumulate` examples are waiting, and on the last micro-batch."""
    if accumulate < 1:
        raise ValueError(f"accumulate must be at least 1, got {accumulate}")
    held = 0.0          # the gradient sum waiting for an update
    seen = 0            # how many examples are behind that sum
    updates = []
    for step, batch in enumerate(batches, start=1):
        if not batch:
            raise ValueError(f"micro-batch {step} is empty")
        held += gradient_sum(weight, batch)
        seen += len(batch)
        if step % accumulate == 0 or step == len(batches):
            gradient = held / seen                  # the mean over every example since the last update
            weight -= learning_rate * gradient
            updates.append({"step": step, "examples": seen, "gradient": gradient, "weight": weight})
            held = 0.0
            seen = 0
    return weight, updates


if __name__ == "__main__":
    weight, updates = train_epoch(0.0, RAGGED, LEARNING_RATE, MIN_EXAMPLES)
    sizes = []
    for update in updates:
        sizes.append(update["examples"])
    if sizes != [5, 5]:
        print(f"NOT OK: expected two updates built from [5, 5] examples; got {sizes}")
        print("Update when at least that many examples are waiting, not on every fourth micro-batch.")
        sys.exit(1)

    packed = []
    for batch in RAGGED:
        packed.append(str(len(batch)))
    print(f"micro-batches of {', '.join(packed)} examples; update when at least {MIN_EXAMPLES} are waiting")
    before = 0.0
    for update in updates:
        print(f"  after micro-batch {update['step']}: {update['examples']} examples, "
              f"mean gradient {update['gradient']:8.4f}, weight {before:.4f} -> {update['weight']:.4f}")
        before = update["weight"]

    # A target the last micro-batches cannot reach: they must still be used.
    last_weight, last_updates = train_epoch(0.0, RAGGED, LEARNING_RATE, 6)
    sizes = []
    for update in last_updates:
        sizes.append(update["examples"])
    if sizes != [6, 4]:
        print(f"NOT OK: with a target of 6, expected updates built from [6, 4] examples; got {sizes}")
        print("The last micro-batch must still produce an update with whatever is waiting.")
        sys.exit(1)
    print(f"with a target of 6: updates built from 6 and 4 examples, weight {last_weight:.4f}")

    assert abs(weight - 2.5182) < 1e-9, "five examples, then the other five"
    print("\nOK")
