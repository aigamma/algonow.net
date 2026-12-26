"""Practice: change one behavior of the worked example.

The count showed that the adapter of the head is two thirds of all the
parameters to train. The team gives the head a smaller rank, 4, and keeps
16 for every other kind of layer. As this file is written, rank_of gives
every layer the default. Change it so that a kind of layer that has a rank
of its own gets that rank.

Hint: the kind of a layer is the last part of its name, as in targeted.
A dictionary gives a value for a key, or a default when the key is not
there, with get.

Expected: the adapter of the head has 122,048 parameters, not 488,192, and
all adapters together 351,424.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

RANK = 16
RANKS = {"head": 4}     # the head gets a rank of its own; every other kind the default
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


def adapter_size(rows, columns, rank):
    """The parameters of one adapter: a matrix of rank by columns, and one
    of rows by rank."""
    return rank * (rows + columns)


def rank_of(name, ranks, default):
    """Your change goes here. As shipped every layer gets the default rank."""
    return default


def count(layers, targets, ranks, default):
    """The parameters of the model, the parameters of its adapters, and
    the size of each adapter by the name of its layer, with a rank for
    each kind of layer."""
    base = 0
    adapters = 0
    sizes = {}
    for name, rows, columns in layers:
        base += rows * columns
        if targeted(name, targets):
            sizes[name] = adapter_size(rows, columns, rank_of(name, ranks, default))
            adapters += sizes[name]
    return base, adapters, sizes


if __name__ == "__main__":
    got = rank_of("head", RANKS, RANK)
    if got != 4:
        print(f"NOT OK: the head has a rank of its own, 4; got {got}")
        sys.exit(1)
    got = rank_of("block0.q", {"q": 8}, RANK)
    if got != 8:
        print(f"NOT OK: the kind of a layer is the last part of its name, so block0.q is a q, and a q has the rank 8 here; got {got}")
        sys.exit(1)
    try:
        got = rank_of("block1.up", RANKS, RANK)
    except KeyError:
        print("NOT OK: a kind of layer that has no rank of its own gets the default, and not an error: use get")
        sys.exit(1)
    if got != RANK:
        print(f"NOT OK: a kind of layer that has no rank of its own gets the default, {RANK}; got {got}")
        sys.exit(1)

    base, adapters, sizes = count(LAYERS, TARGETS, RANKS, RANK)
    one, before, default = count(LAYERS, TARGETS, {}, RANK)
    print(f"a rank of {RANKS['head']} for the head, and {RANK} for every other kind of layer")
    print(f"the adapter of the head: {sizes['head']:>9,} parameters, where rank {RANK} gave {default['head']:,}")
    print(f"all adapters together:   {adapters:>9,} parameters, where rank {RANK} gave {before:,}")
    print(f"that is {100 * adapters / base:.2f} percent of the model")
    print("\nOK")
