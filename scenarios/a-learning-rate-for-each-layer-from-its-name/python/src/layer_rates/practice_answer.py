"""Answer to the practice variation: the number of the layer is the first
part of the name that is a whole number. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def layer_of(name):
    """The number of the layer of a parameter: the first part of its name
    that is a whole number, or None when no part is."""
    for part in name.split("."):
        if part.isdigit():
            return int(part)
    return None
# --- answer ends ---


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
