"""Worked example: choose which parameters get weight decay by their shape.

Orbit fine-tunes a small language model. Its training script came from an
older project, and holds a list of name pieces that get no weight decay:
"bias" and "LayerNorm.weight". The new model calls its normalization layers
ln_1, ln_2, and ln_f, so the list never matched their weights, and every
training step pulled them toward zero. Nothing failed, and nothing said so.
This file makes the choice by shape: a parameter with two or more
dimensions is a matrix and gets weight decay, and every other one does not.

Input: the name and the shape of the twelve parameters of a small model,
inline.
Output: for each parameter the group it gets as shipped and by shape, what
each piece of the old list matched, the size of the groups, and what decay
alone does to a weight that was decayed by mistake.
Run alone: python solution.py
"""
import math

# The parameters of a small model: the name of each, and its shape.
PARAMETERS = {
    "embed.weight": (1000, 32),
    "h.0.ln_1.weight": (32,),
    "h.0.ln_1.bias": (32,),
    "h.0.attn.weight": (96, 32),
    "h.0.attn.bias": (96,),
    "h.0.ln_2.weight": (32,),
    "h.0.ln_2.bias": (32,),
    "h.0.mlp.weight": (128, 32),
    "h.0.mlp.bias": (128,),
    "ln_f.weight": (32,),
    "ln_f.bias": (32,),
    "head.weight": (1000, 32),
}
NO_DECAY_NAMES = ["bias", "LayerNorm.weight"]      # the list from the older project
RATE = 0.0003                                      # the learning rate
DECAY = 0.1                                        # the weight decay
STEPS = 20000                                      # the optimizer steps of the run


def matched(parameters, piece):
    """How many names contain the piece. A piece that is in no name is a
    rule that does nothing."""
    count = 0
    for name in parameters:
        if piece in name:
            count += 1
    return count


def split_by_name(parameters, pieces):
    """What shipped: a parameter gets no decay when its name contains one
    of the pieces."""
    decay = []
    no_decay = []
    for name in parameters:
        listed = False
        for piece in pieces:
            if piece in name:
                listed = True
        if listed:
            no_decay.append(name)
        else:
            decay.append(name)
    return decay, no_decay


def split_by_shape(parameters):
    """A parameter with two or more dimensions gets decay: the matrices.
    One with fewer does not: the biases and the normalization weights."""
    decay = []
    no_decay = []
    for name, shape in parameters.items():
        if len(shape) >= 2:
            decay.append(name)
        else:
            no_decay.append(name)
    return decay, no_decay


def check_groups(parameters, groups):
    """Every parameter has to be in the groups exactly once. One that is
    missing is never trained, and nothing says so."""
    for name in parameters:
        found = 0
        for group in groups:
            found += group.count(name)
        if found != 1:
            raise ValueError(f"{name} is in the groups {found} times, and has to be there exactly once")


def kept(steps, rate, decay):
    """What decay alone leaves of a weight: every step multiplies it by
    1 - rate * decay."""
    return (1 - rate * decay) ** steps


if __name__ == "__main__":
    shipped_decay, shipped_free = split_by_name(PARAMETERS, NO_DECAY_NAMES)
    decay, free = split_by_shape(PARAMETERS)
    check_groups(PARAMETERS, [decay, free])

    mistaken = []
    print(f"{'parameter':<18}{'shape':<12}{'values':>7}   {'as shipped':<11}by shape")
    for name, shape in PARAMETERS.items():
        old = "decay" if name in shipped_decay else "no decay"
        new = "decay" if name in decay else "no decay"
        mark = ""
        if old != new:
            mistaken.append(name)
            mark = "   <- differs"
        print(f"{name:<18}{str(shape):<12}{math.prod(shape):>7,}   {old:<11}{new}{mark}")

    print()
    for piece in NO_DECAY_NAMES:
        print(f'the piece "{piece}" is in {matched(PARAMETERS, piece)} names')
    print(f"as shipped: {len(shipped_decay)} parameters with decay, {len(shipped_free)} without")
    print(f"by shape:   {len(decay)} parameters with decay, {len(free)} without")
    print(f"decayed by mistake: {', '.join(mistaken)}")
    print(f"decay alone leaves {kept(STEPS, RATE, DECAY):.0%} of such a weight after {STEPS:,} steps")
    try:
        check_groups(PARAMETERS, [decay[:-1], free])
    except ValueError as error:
        print(f"a grouping that forgets the head is refused: {error}")

    assert decay == ["embed.weight", "h.0.attn.weight", "h.0.mlp.weight", "head.weight"]
    assert len(decay) + len(free) == len(PARAMETERS)
    assert matched(PARAMETERS, "LayerNorm.weight") == 0
    print("\nOK")
