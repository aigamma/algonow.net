"""Worked example: count the optimizer steps a run will take.

Orbit fine-tunes a support model on 9,973 examples for 3 epochs, in
micro-batches of 8, with gradients accumulated over 4 micro-batches. The
learning rate follows a schedule that warms up and then falls to zero, and
the schedule has to be told how many steps the run has. The config computed
examples times epochs divided by the batch size: 3,739. But the optimizer
steps once for every 4 micro-batches, so the run has 936 steps. Training
ended with the schedule a quarter done.

Input: the size of the run, inline.
Output: the count of steps, and what the schedule does at the end of the run
with the count that shipped and with the right one.
Run alone: python solution.py
"""
import math

EXAMPLES = 9973
BATCH_SIZE = 8                          # examples in a micro-batch
ACCUMULATE = 4                          # micro-batches for one step of the optimizer
EPOCHS = 3
WARMUP_SHARE = 0.1                      # the part of the schedule that warms up


def groups(items, size):
    """How many groups of `size` it takes to hold `items`, when the last
    group may be short."""
    if items < 0 or size < 1:
        raise ValueError(f"cannot put {items} items into groups of {size}")
    full, rest = divmod(items, size)
    if rest:
        return full + 1
    return full


def optimizer_steps(examples, batch_size, accumulate, epochs):
    """How often the optimizer steps in the run. A short last micro-batch
    still counts, and so do the micro-batches left over at the end of an
    epoch: they get a step of their own."""
    if examples < 1 or epochs < 1:
        raise ValueError("a run needs at least 1 example and 1 epoch")
    batches = groups(examples, batch_size)
    return groups(batches, accumulate) * epochs


def shipped_steps(examples, batch_size, epochs):
    """What shipped: micro-batches, rounded down, with no thought for the
    accumulation."""
    return examples * epochs // batch_size


def learning_rate(step, total, warmup):
    """The share of the peak learning rate at a step, counted from 0: a
    straight climb over the warmup, then half a cosine wave down to zero."""
    if not 0 <= step < total:
        raise ValueError(f"the schedule has {total} steps, and step {step} is not one of them")
    if step < warmup:
        return (step + 1) / warmup
    return 0.5 * (1 + math.cos(math.pi * (step - warmup) / (total - warmup)))


if __name__ == "__main__":
    batches = groups(EXAMPLES, BATCH_SIZE)
    in_epoch = groups(batches, ACCUMULATE)
    steps = optimizer_steps(EXAMPLES, BATCH_SIZE, ACCUMULATE, EPOCHS)
    print(f"{EXAMPLES:,} examples, micro-batches of {BATCH_SIZE}, {ACCUMULATE} of them for a step, {EPOCHS} epochs")
    print(f"  micro-batches in an epoch:   {batches:,}   (the last one holds {EXAMPLES % BATCH_SIZE} examples)")
    print(f"  optimizer steps in an epoch: {in_epoch:,}     (the last one sums {batches % ACCUMULATE} micro-batches)")
    print(f"  optimizer steps in the run:  {steps:,}")

    planned = shipped_steps(EXAMPLES, BATCH_SIZE, EPOCHS)
    print(f"\nthe schedule that shipped was built for {planned:,} steps, and the run stopped at {steps:,}")
    for label, total in (("as shipped:", planned), ("with the count:", steps)):
        warmup = round(WARMUP_SHARE * total)
        last = learning_rate(steps - 1, total, warmup)
        print(f"  {label:<16}warmup takes {warmup:>3} steps, {warmup / steps:.0%} of the run; the last step runs at {last:.1%} of the peak")

    assert steps == 936 and planned == 3739
    assert learning_rate(steps - 1, steps, round(WARMUP_SHARE * steps)) < 0.001
    assert learning_rate(steps - 1, planned, round(WARMUP_SHARE * planned)) > 0.9
    print("\nOK")
