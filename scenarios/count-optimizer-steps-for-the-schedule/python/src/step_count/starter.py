"""Practice: change one behavior of the worked example.

The worked example counts for a loop that keeps what is left over: a short
last micro-batch is used, and micro-batches that do not fill a group still
get a step at the end of the epoch. Many loops drop both. Write
optimizer_steps_dropping for such a loop: a micro-batch counts only when it
is full, and a step is taken only for a full group of micro-batches.

Hint: integer division rounds down, which is what dropping means.
examples // batch_size is the number of full micro-batches, and that number
// accumulate is the number of full groups in an epoch.

Expected: 933 steps for the run of the worked example, where the loop that
keeps the leftovers takes 936.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

EXAMPLES = 9973
BATCH_SIZE = 8                          # examples in a micro-batch
ACCUMULATE = 4                          # micro-batches for one step of the optimizer
EPOCHS = 3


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


def optimizer_steps_dropping(examples, batch_size, accumulate, epochs):
    """Your change goes here. As shipped it counts for the loop of the
    worked example, which keeps what is left over."""
    return optimizer_steps(examples, batch_size, accumulate, epochs)


if __name__ == "__main__":
    kept = optimizer_steps(EXAMPLES, BATCH_SIZE, ACCUMULATE, EPOCHS)
    dropped = optimizer_steps_dropping(EXAMPLES, BATCH_SIZE, ACCUMULATE, EPOCHS)
    if dropped != 933:
        print(f"NOT OK: a loop that drops what is left over steps 311 times in an epoch, 933 times in the run; got {dropped}")
        print("Round down twice: to full micro-batches, and then to full groups of them.")
        sys.exit(1)
    even = 9984
    if optimizer_steps_dropping(even, BATCH_SIZE, ACCUMULATE, EPOCHS) != optimizer_steps(even, BATCH_SIZE, ACCUMULATE, EPOCHS):
        print(f"NOT OK: {even:,} examples leave nothing over, so both loops step {optimizer_steps(even, BATCH_SIZE, ACCUMULATE, EPOCHS)} times; got {optimizer_steps_dropping(even, BATCH_SIZE, ACCUMULATE, EPOCHS)}")
        sys.exit(1)
    tiny = optimizer_steps_dropping(30, BATCH_SIZE, ACCUMULATE, 2)
    if tiny != 0:
        print(f"NOT OK: 30 examples make 3 full micro-batches, which never fill a group of 4, so there is no step at all; got {tiny}")
        sys.exit(1)

    print(f"{EXAMPLES:,} examples, micro-batches of {BATCH_SIZE}, {ACCUMULATE} of them for a step, {EPOCHS} epochs")
    print(f"  a loop that keeps what is left over steps {kept} times")
    print(f"  a loop that drops what is left over steps {dropped} times: {dropped // EPOCHS} in each epoch")
    print(f"{even:,} examples divide evenly, and both loops step {optimizer_steps(even, BATCH_SIZE, ACCUMULATE, EPOCHS)} times")
    print(f"30 examples in a loop that drops what is left over: {tiny} steps in 2 epochs, so the model never changes")
    print("\nOK")
