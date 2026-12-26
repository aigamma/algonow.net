"""Worked example: count the parameters of the adapters before the run.

Orbit fine-tunes its model with low-rank adapters: beside a weight of
rows by columns, an adapter of rank r adds r times (rows + columns)
parameters, and only those are trained. The plan that shipped said two
times the rank times the hidden width for each layer, as if every weight
were square. The model's widest layer is 30,000 by 512, and the run was
five times the size that the plan had promised. This file counts every
adapter from the shape of its own layer.

Input: the layers of a small model with their shapes, a rank, and the
kinds of layer that get an adapter, inline.
Output: the estimate that shipped, the count, and the count layer by layer.
Run alone: python solution.py
"""

RANK = 16
HIDDEN = 512
TARGETS = ["q", "v", "up", "down", "head"]

LAYERS = [              # (name, rows, columns)
    ("embedding", 30000, 512),
    ("block0.q", 512, 512), ("block0.v", 512, 512), ("block0.up", 2048, 512), ("block0.down", 512, 2048),
    ("block1.q", 512, 512), ("block1.v", 512, 512), ("block1.up", 2048, 512), ("block1.down", 512, 2048),
    ("head", 30000, 512),
]


def targeted(name, targets):
    """Whether a layer gets an adapter: its kind is the last part of its
    name, after the last point."""
    return name.split(".")[-1] in targets


def estimate_shipped(layers, targets, rank, hidden):
    """What shipped: two times the rank times the hidden width for each
    layer that gets an adapter, whatever its shape."""
    count = 0
    for name, rows, columns in layers:
        if targeted(name, targets):
            count += 1
    return 2 * rank * hidden * count


def adapter_size(rows, columns, rank):
    """The parameters of one adapter: a matrix of rank by columns, and one
    of rows by rank."""
    return rank * (rows + columns)


def count(layers, targets, rank):
    """The parameters of the model, the parameters of its adapters, and
    the size of each adapter by the name of its layer."""
    base = 0
    adapters = 0
    sizes = {}
    for name, rows, columns in layers:
        base += rows * columns
        if targeted(name, targets):
            sizes[name] = adapter_size(rows, columns, rank)
            adapters += sizes[name]
    return base, adapters, sizes


if __name__ == "__main__":
    guess = estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN)
    base, adapters, sizes = count(LAYERS, TARGETS, RANK)
    print(f"{len(LAYERS)} layers, {base:,} parameters; adapters of rank {RANK} on {len(sizes)} of them")

    print(f"\n{'layer':<14}{'shape':>14}{'adapter':>10}")
    for name, rows, columns in LAYERS:
        shape = f"{rows} x {columns}"
        if name in sizes:
            print(f"{name:<14}{shape:>14}{sizes[name]:>10,}")
        else:
            print(f"{name:<14}{shape:>14}{'none':>10}")

    largest = max(sizes, key=sizes.get)
    print(f"\nas shipped, the estimate: {guess:>9,} parameters to train, {100 * guess / base:.2f} percent of the model")
    print(f"counted layer by layer:   {adapters:>9,} parameters to train, {100 * adapters / base:.2f} percent of the model")
    print(f"the adapter of {largest} alone is {sizes[largest]:,}: {100 * sizes[largest] / adapters:.0f} percent of them")

    assert adapters > 4 * guess, "the count is more than four times the estimate"
    assert sizes["block0.q"] * 9 == guess, "the estimate is right for a square layer, and for nothing else"
    assert largest == "head"
    print("\nOK")
