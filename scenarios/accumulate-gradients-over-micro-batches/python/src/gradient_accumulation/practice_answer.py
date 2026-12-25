"""Answer to the practice variation: train_epoch updates as soon as at least
min_examples examples are waiting, and on the last micro-batch. Everything
outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def train_epoch(weight, batches, learning_rate, min_examples):
    """One pass over the micro-batches. The weight is updated as soon as at
    least `min_examples` examples are waiting, and on the last micro-batch."""
    if min_examples < 1:
        raise ValueError(f"min_examples must be at least 1, got {min_examples}")
    held = 0.0          # the gradient sum waiting for an update
    seen = 0            # how many examples are behind that sum
    updates = []
    for step, batch in enumerate(batches, start=1):
        if not batch:
            raise ValueError(f"micro-batch {step} is empty")
        held += gradient_sum(weight, batch)
        seen += len(batch)
        if seen >= min_examples or step == len(batches):
            gradient = held / seen                  # the mean over every example since the last update
            weight -= learning_rate * gradient
            updates.append({"step": step, "examples": seen, "gradient": gradient, "weight": weight})
            held = 0.0
            seen = 0
    return weight, updates
# --- answer ends ---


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
