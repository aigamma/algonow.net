"""Practice: change one behavior of the worked example.

Some training recipes keep weight decay off the embeddings as well. The
shape rule cannot tell: a table of embeddings is a matrix like any other.
Write split_sparing_embeddings: like split_by_shape, and a parameter whose
name starts with "embed." gets no decay either.

Hint: name.startswith("embed.") is True for such a name. A parameter gets
decay when it has two or more dimensions and is not one of those.

Expected: embed.weight moves to the group without decay, so 3 parameters
get decay and 9 do not. head.weight has the shape of the embeddings, and
keeps its decay.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


def split_sparing_embeddings(parameters):
    """Your change goes here. As shipped it is the shape rule of the worked
    example, which decays the embeddings."""
    return split_by_shape(parameters)


if __name__ == "__main__":
    decay, free = split_sparing_embeddings(PARAMETERS)
    if "embed.weight" not in free:
        print("NOT OK: embed.weight has to be in the group without decay")
        print('A parameter whose name starts with "embed." gets no decay, whatever its shape.')
        sys.exit(1)
    try:
        check_groups(PARAMETERS, [decay, free])
    except ValueError as error:
        print(f"NOT OK: {error}")
        sys.exit(1)
    if decay != ["h.0.attn.weight", "h.0.mlp.weight", "head.weight"]:
        print(f"NOT OK: the other three matrices keep their decay, head.weight among them; got decay for {', '.join(decay)}")
        sys.exit(1)

    plain_decay, plain_free = split_by_shape(PARAMETERS)
    print(f"{'parameter':<18}{'shape':<12}{'by shape':<11}sparing the embeddings")
    for name, shape in PARAMETERS.items():
        old = "decay" if name in plain_decay else "no decay"
        new = "decay" if name in decay else "no decay"
        mark = ""
        if old != new:
            mark = "   <- differs"
        print(f"{name:<18}{str(shape):<12}{old:<11}{new}{mark}")
    print(f"\nby shape:               {len(plain_decay)} parameters with decay, {len(plain_free)} without")
    print(f"sparing the embeddings: {len(decay)} parameters with decay, {len(free)} without")
    print("\nOK")
