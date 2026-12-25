"""Worked example: accumulate gradients over micro-batches.

Orbit's fine-tuning recipe calls for batches of eight examples, and the
accelerator holds two at a time. The fix is to run four micro-batches of two,
add up their gradients, and update once. The loop that shipped added the four
gradients and stepped with the sum, so every update was four times too large,
and it stepped only when four had arrived, so the last micro-batch of every
epoch was never used. This file does it correctly for a model with one weight,
where every number can be checked by hand.

Input: ten (x, y) examples inline, in five micro-batches of two.
Output: every update of the first epoch, then the weight after each update
over three epochs for three loops. Run alone: python solution.py
"""

# Ten examples of y = 3x with a little noise, in micro-batches of two.
MICRO_BATCHES = [
    [(1, 3), (2, 6)],
    [(1, 2), (3, 9)],
    [(2, 7), (1, 4)],
    [(2, 5), (3, 10)],
    [(1, 3), (2, 6)],
]
LEARNING_RATE = 0.15
ACCUMULATE = 4          # micro-batches per update: 4 x 2 examples is the batch of 8 the recipe wants


def gradient_sum(weight, batch):
    """The sum of each example's gradient for the model prediction = weight * x
    with squared error: (prediction - y) * x."""
    total = 0.0
    for x, y in batch:
        total += (weight * x - y) * x
    return total


def train_epoch(weight, batches, learning_rate, accumulate):
    """One pass over the micro-batches. The weight is updated on every
    `accumulate`-th micro-batch, and on the last one whatever is waiting."""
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


def shipped_epoch(weight, batches, learning_rate, accumulate):
    """What shipped: add up the micro-batch gradients and step with the sum,
    and only when `accumulate` of them have arrived."""
    held = 0.0
    updates = []
    for step, batch in enumerate(batches, start=1):
        held += gradient_sum(weight, batch) / len(batch)
        if step % accumulate == 0:
            weight -= learning_rate * held          # the sum of four gradients, never divided by four
            updates.append({"step": step, "weight": weight})
            held = 0.0
    return weight, updates                          # a micro-batch still held is thrown away


def run_epochs(epoch, batches, accumulate, epochs=3):
    """Run `epoch` (train_epoch or shipped_epoch) several times from a weight
    of 0.0. Returns the final weight, and the weight after every update as one
    printed row."""
    weight = 0.0
    row = ""
    for number in range(epochs):
        weight, updates = epoch(weight, batches, LEARNING_RATE, accumulate)
        for update in updates:
            row += f"{update['weight']:9.4f}"
    return weight, row


if __name__ == "__main__":
    examples = 0
    for batch in MICRO_BATCHES:
        examples += len(batch)
    print(f"one weight, {examples} examples in {len(MICRO_BATCHES)} micro-batches, learning rate {LEARNING_RATE}, accumulate {ACCUMULATE}")

    print("\nepoch 1, accumulated")
    before = 0.0
    weight, updates = train_epoch(before, MICRO_BATCHES, LEARNING_RATE, ACCUMULATE)
    for update in updates:
        print(f"  after micro-batch {update['step']}: {update['examples']} examples, "
              f"mean gradient {update['gradient']:8.4f}, weight {before:.4f} -> {update['weight']:.4f}")
        before = update["weight"]

    # The same ten examples as one batch of eight and one of two, updated after every batch.
    big_batches = [MICRO_BATCHES[0] + MICRO_BATCHES[1] + MICRO_BATCHES[2] + MICRO_BATCHES[3], MICRO_BATCHES[4]]
    print("\nweight after each update, three epochs")
    accumulated, row = run_epochs(train_epoch, MICRO_BATCHES, ACCUMULATE)
    print(f"  accumulated, 4 x 2   {row}")
    direct, row = run_epochs(train_epoch, big_batches, 1)
    print(f"  batches of 8 and 2   {row}")
    shipped, row = run_epochs(shipped_epoch, MICRO_BATCHES, ACCUMULATE)
    print(f"  what shipped         {row}")

    try:
        train_epoch(0.0, MICRO_BATCHES, LEARNING_RATE, 0)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert abs(accumulated - direct) < 1e-12, "accumulating four micro-batches is training on the batch of eight"
    assert abs(accumulated - 3.0) < 0.1, "the weight settles near 3"
    assert abs(shipped) > 10, "a step four times too large overshoots further each time"
    print("\nOK")
