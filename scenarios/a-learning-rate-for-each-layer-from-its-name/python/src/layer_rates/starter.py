"""Practice: change one behavior of the worked example.

Other models name their layers in other ways: h.7.attn.weight has its
number in the second part, and decoder.layers.3.fc1.weight in the
third. As the file is written, layer_of looks at the third part only,
as the worked example does, so it finds no layer in h.7.attn.weight.
Change layer_of so that it gives the number of the layer wherever it
stands: the first part of the name that is a whole number. A name with
no such part has no layer, and gets None.

Hint: go through name.split("."), and return int(part) for the first
part for which part.isdigit() is true.

Expected: 5 of 6 names have a layer number.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# the names of parameters in three models, which name their layers in three ways
NAMES = [
    "encoder.layer.10.output.weight",
    "h.0.attn.weight",
    "h.11.mlp.weight",
    "decoder.layers.3.fc1.weight",
    "decoder.layers.12.fc2.weight",
    "classifier.weight",
]


def layer_of(name):
    """Your change goes here. As shipped: the number of the layer is the
    third part of the name, when that part is a whole number."""
    parts = name.split(".")
    if len(parts) > 2 and parts[2].isdigit():
        return int(parts[2])
    return None


if __name__ == "__main__":
    got = layer_of("h.7.attn.weight")
    if got != 7:
        print(f"NOT OK: in h.7.attn.weight the number is the second part: 7; got {got!r}")
        sys.exit(1)
    got = layer_of("h.10.attn.weight")
    if got != 10:
        print(f"NOT OK: a number of two digits is read whole: 10; got {got!r}")
        sys.exit(1)
    got = layer_of("decoder.layers.3.fc1.weight")
    if got != 3:
        print(f"NOT OK: the 1 in fc1 is no part of the number of the layer: 3; got {got!r}")
        sys.exit(1)
    got = layer_of("h.0.attn.weight")
    if got != 0:
        print(f"NOT OK: layer 0 is a layer like any other: 0; got {got!r}")
        sys.exit(1)

    print(f"{len(NAMES)} names from three models\n")
    print(f"{'name':<32}layer")
    found = 0
    for name in NAMES:
        layer = layer_of(name)
        print(f"{name:<32}{'none' if layer is None else layer}")
        if layer is not None:
            found += 1
    print(f"\n{found} of {len(NAMES)} names have a layer number")
    print("\nOK")
